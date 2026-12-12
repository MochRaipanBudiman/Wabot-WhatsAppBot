const config = require('../config');
const effective = require('../services/effective');
const groupAccess = require('../services/groupAccess');
const moderation = require('../services/moderation');
const { isAdminOrOwner } = require('../services/contact');
const { getCommands } = require('../commands');
const stats = require('../services/stats');
const autoReply = require('../services/autoReply');
const aiReply = require('../services/aiReply');
const media = require('../services/media');
const rateLimit = require('../services/rateLimit');
const { MessageMedia } = require('whatsapp-web.js');

const pendingNameLookups = new Set();

function cacheSenderName(msg) {
  const sender = msg.author || msg.from;
  if (!sender || stats.hasName(sender) || pendingNameLookups.has(sender)) return;
  if (typeof msg.getContact !== 'function') return;

  pendingNameLookups.add(sender);
  Promise.resolve()
    .then(() => msg.getContact())
    .then((contact) => {
      if (!contact) return;
      const name = contact.pushname || contact.name || contact.shortName || contact.number;
      if (name) stats.setName(sender, name);
    })
    .catch(() => {})
    .finally(() => pendingNameLookups.delete(sender));
}

// Perintah tertentu bisa dibatasi hanya untuk admin grup/owner (global maupun
// per grup). Hanya berlaku di grup; chat pribadi selalu boleh.
async function hanyaAdmin(msg, key) {
  if (!key || !msg.from || !msg.from.endsWith('@g.us')) return false;
  const daftar = effective.getAdminOnlyCommands(msg.from);
  if (!daftar.includes(key)) return false;
  try {
    const chat = typeof msg.getChat === 'function' ? await msg.getChat() : null;
    return !(await isAdminOrOwner(msg, chat));
  } catch (_) {
    return true; // gagal memverifikasi keanggotaan -> tolak demi keamanan
  }
}

async function jalankan(msg, nama, args, label = nama) {
  const key = String(nama || '').toLowerCase();
  const commands = getCommands(msg.from);
  if (!key || !Object.hasOwn(commands, key)) return false;

  const command = commands[key];
  if (!command || typeof command.execute !== 'function') return false;

  if (await hanyaAdmin(msg, key)) {
    try {
      await msg.reply(`Maaf, perintah *${nama}* hanya bisa dipakai admin grup.`);
    } catch (err) {
      console.error('Gagal mengirim balasan izin:', err.message);
    }
    return true;
  }

  // Batas laju: pesan yang terlalu cepat diabaikan diam-diam agar bot tidak
  // ikut membanjiri chat. Semua hitungan per pengirim di chat yang sama.
  const batas = effective.getRateLimits();
  const pengirim = msg.author || msg.from;
  if (batas.commandSeconds > 0
    && !rateLimit.commandAllowed(msg.from, pengirim, batas.commandSeconds).allowed) {
    return true;
  }
  const jedaPerintah = Number(command.cooldown) > 0 ? Number(command.cooldown) : 0;
  if (jedaPerintah > 0
    && !rateLimit.namedCooldown(`cmd:${key}`, msg.from, pengirim, jedaPerintah).allowed) {
    return true;
  }
  if (key === 'tagall' && batas.tagallSeconds > 0
    && !rateLimit.namedCooldown('tagall', msg.from, pengirim, batas.tagallSeconds).allowed) {
    return true;
  }

  stats.recordCommand(key);

  try {
    await command.execute(msg, args);
  } catch (err) {
    console.error(`Error pada perintah ${label}:`, err);
    try {
      await msg.reply('Maaf, terjadi kesalahan saat menjalankan perintah.');
    } catch (replyErr) {
      stats.recordSendError();
      console.error('Gagal mengirim balasan error:', replyErr.message);
    }
  }
  return true;
}

// Kirim balasan teks, gambar, atau gambar dengan caption teks.
async function kirimBalasan(msg, balasan) {
  const file = balasan.image ? media.resolve(balasan.image) : null;
  if (!file) {
    if (balasan.text) await msg.reply(balasan.text);
    return;
  }
  const gambar = MessageMedia.fromFilePath(file);
  await msg.reply(gambar, undefined, { caption: balasan.text || '' });
}

// Jeda auto-reply per pengirim. Dicek setelah ada aturan yang cocok, agar
// pesan yang tidak memicu balasan tidak ikut menghabiskan jendela.
function autoReplyDibatasi(chatId, sender) {
  const menit = effective.getRateLimits().autoReplyMinutes;
  return menit > 0 && !rateLimit.autoReplyAllowed(chatId, sender, menit).allowed;
}

module.exports = async (msg) => {
  // Abaikan status, pesan dari diri sendiri, broadcast, dan channel/newsletter
  if (
    !msg ||
    !msg.from ||
    msg.from === 'status@broadcast' ||
    msg.fromMe ||
    msg.from.includes('@broadcast') ||
    msg.from.endsWith('@newsletter')
  ) {
    return;
  }

  const isGroup = msg.from.endsWith('@g.us');

  // Filter grup sesuai toggle izin di dashboard
  if (config.groupOnly && !isGroup) return;
  if (isGroup && !groupAccess.isAllowed(msg.from)) return;

  // Nomor/grup yang diabaikan diperlakukan seperti tidak ada pesan sama sekali.
  if (effective.isIgnored(msg.from, msg.author || msg.from)) return;

  // Moderasi grup: link/spam dihapus lebih dulu, sebelum statistik & balasan.
  if (isGroup) {
    try {
      if (await moderation.handle(msg)) return;
    } catch (err) {
      console.error('Gagal menjalankan moderasi:', err.message);
    }
  }

  stats.record(msg);
  cacheSenderName(msg);

  if (isGroup && process.send) process.send({ type: 'group_seen', id: msg.from });

  // Respons dari tombol menu interaktif (kompatibilitas mundur)
  const buttonId = msg.selectedButtonId;
  if (buttonId && buttonId.startsWith('cmd:')) {
    const nama = buttonId.slice(4);
    const ditemukan = await jalankan(msg, nama, [], nama);
    if (!ditemukan) await msg.reply('Tombol ini tidak lagi tersedia.');
    return;
  }

  const body = (msg.body || '').trim();
  if (!body) return;

  const prefix = effective.getPrefix(msg.from);

  if (!body.startsWith(prefix)) {
    // Jam tenang: bot tidak membalas otomatis, tetapi perintah tetap dilayani.
    if (effective.isQuietNow()) return;

    // Auto-reply kata kunci (diatur dari dashboard) didahulukan dari AI.
    const balasan = await autoReply.findReplyFull(body, msg);
    if (balasan) {
      if (autoReplyDibatasi(msg.from, msg.author || msg.from)) return;
      try {
        await kirimBalasan(msg, balasan);
      } catch (err) {
        stats.recordSendError();
        throw err;
      }
      return;
    }

    // Balas AI: hanya bila aktif, sesuai cakupan, dan kuota key tersedia.
    const jawaban = await aiReply.replyWithMeta(msg.from, body);
    if (jawaban.ok) {
      stats.recordAi(true);
      try {
        await msg.reply(jawaban.text);
      } catch (err) {
        stats.recordSendError();
        throw err;
      }
    } else if (jawaban.reason === 'error') {
      stats.recordAi(false);
    }
    return;
  }

  const afterPrefix = body.slice(prefix.length).trim();
  if (!afterPrefix) return;

  const [rawName, ...args] = afterPrefix.split(/\s+/);
  // Abaikan tanda baca acak setelah prefix (misal "!!", "!?", atau "...")
  if (!/^[a-z0-9_-]+$/i.test(rawName)) return;

  const ditemukan = await jalankan(msg, rawName, args, rawName);
  if (ditemukan) return;

  // Bukan perintah terdaftar. Pesan bisa saja berupa auto-reply yang kata
  // kuncinya kebetulan diawali prefix grup (misal "/linkds" di grup ber-prefix
  // "/"). Cocokkan teks utuh dulu sebelum menjawab "tidak dikenal".
  const balasan = await autoReply.findReplyFull(body, msg);
  if (balasan) {
    if (autoReplyDibatasi(msg.from, msg.author || msg.from)) return;
    try {
      await kirimBalasan(msg, balasan);
    } catch (err) {
      stats.recordSendError();
      throw err;
    }
    return;
  }

  await msg.reply(`Perintah *${rawName}* tidak dikenal. Ketik *${prefix}help* untuk daftar perintah.`);
};
