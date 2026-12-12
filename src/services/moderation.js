const effective = require('./effective');
const { isAdminOrOwner } = require('./contact');
const moderationLog = require('./moderationLog');
const stats = require('./stats');

const WARN_COOLDOWN_MS = 60 * 1000;
const MAX_TRACKED_CHATS = 500;

// `${chatId}|${sender}` -> daftar timestamp pesan terakhir
const spamHits = new Map();
// `${chatId}|${sender}|${reason}` -> kapan terakhir diperingatkan
const warnAt = new Map();

// Link biasa (http/https/www) dan undangan platform yang sering dipakai spam.
const LINK_RE = new RegExp(
  '(?:' +
    'https?:\\/\\/[^\\s]+|www\\.[^\\s]+|' +
    '(?:chat\\.whatsapp\\.com|discord\\.gg|discord\\.com\\/invite|t\\.me|telegram\\.me|wa\\.me|bit\\.ly|cutt\\.ly|s\\.id|linktr\\.ee|linktree\\.com)\\/[^\\s]+' +
  ')',
  'gi'
);

function normalizeHost(value) {
  return String(value || '')
    .trim()
    .replace(/^[a-z]+:\/\//i, '')
    .split('/')[0]
    .split(':')[0]
    .toLowerCase()
    .replace(/^www\./, '');
}

function parseWhitelist(value) {
  const list = Array.isArray(value) ? value : String(value || '').split(/[\s,;]+/);
  const host = list.map(normalizeHost).filter((item) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(item));
  return [...new Set(host)];
}

function hostOf(link) {
  const raw = String(link || '').trim().replace(/[)\]}.,;:!?]+$/, '');
  if (!raw) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return normalizeHost(url.hostname);
  } catch (_) {
    return '';
  }
}

// Mengembalikan link pertama yang tidak diizinkan, atau null.
function findLink(text, whitelist = []) {
  const body = String(text || '');
  const allowed = parseWhitelist(whitelist);
  for (const link of body.match(LINK_RE) || []) {
    const host = hostOf(link);
    if (!host) continue;
    if (allowed.some((domain) => host === domain || host.endsWith(`.${domain}`))) continue;
    return link;
  }
  return null;
}

function pruneSpam(now) {
  if (spamHits.size <= MAX_TRACKED_CHATS) return;
  for (const [key, list] of spamHits) {
    const terakhir = list[list.length - 1] || 0;
    if (now - terakhir > 10 * 60 * 1000) spamHits.delete(key);
  }
}

// Mencatat pesan dan mengembalikan true bila melewati batas dalam jendela waktu.
function trackSpam(chatId, sender, max, windowSec, now = Date.now()) {
  const key = `${chatId}|${sender}`;
  const windowMs = Math.max(1, Number(windowSec) || 10) * 1000;
  const batas = Math.max(1, Number(max) || 5);
  pruneSpam(now);
  const list = (spamHits.get(key) || []).filter((time) => now - time < windowMs);
  list.push(now);
  if (list.length > 200) list.splice(0, list.length - 200);
  spamHits.set(key, list);
  return list.length > batas;
}

function resetSpamTracker() {
  spamHits.clear();
  warnAt.clear();
}

function renderWarn(template, values) {
  return Object.entries(values).reduce(
    (text, [token, value]) => text.split(token).join(value),
    String(template || '')
  );
}

function nomorDari(id) {
  const raw = String(id || '');
  return raw.endsWith('@c.us') ? raw.split('@')[0].replace(/\D/g, '') : '';
}

function sudahDiperingatkan(key, now) {
  const terakhir = warnAt.get(key) || 0;
  if (now - terakhir <= WARN_COOLDOWN_MS) return true;
  warnAt.set(key, now);
  return false;
}

async function kirimPeringatan(msg, chatId, sender, reason, template) {
  const now = Date.now();
  if (sudahDiperingatkan(`${chatId}|${sender}|${reason}`, now)) return;

  const nomor = nomorDari(sender);
  const teks = renderWarn(template, {
    '{mention}': nomor ? `@${nomor}` : 'Kamu',
    '{reason}': reason,
  }).slice(0, 500);
  if (!teks.trim()) return;

  try {
    // Dikirim sebelum pesan dihapus agar kutipan balasannya masih valid.
    if (nomor) await msg.reply(teks, chatId, { mentions: [sender] });
    else await msg.reply(teks);
  } catch (err) {
    console.error('Gagal mengirim peringatan moderasi:', err.message);
  }
}

// Mengembalikan true bila pesan diblokir (dihapus), sehingga handler berhenti.
async function handle(msg) {
  const chatId = String(msg?.from || '');
  if (!chatId.endsWith('@g.us')) return false;

  const cfg = effective.getModerationConfig(chatId);
  if (!cfg.enabled || (!cfg.antiLink && !cfg.antiSpam)) return false;

  const body = String(msg.body || '').trim();
  const sender = msg.author || chatId;

  let reason = '';
  if (cfg.antiLink) {
    if (findLink(body, cfg.linkWhitelist)) reason = 'link tidak diizinkan di grup ini';
  }
  if (!reason && cfg.antiSpam && trackSpam(chatId, sender, cfg.max, cfg.windowSec)) {
    reason = `terlalu banyak pesan (${cfg.max} pesan / ${cfg.windowSec} detik)`;
  }
  if (!reason) return false;

  // Admin grup & owner tidak pernah dimoderasi. Cek ini mahal, jadi baru
  // dijalankan ketika ada pelanggaran.
  try {
    const chat = typeof msg.getChat === 'function' ? await msg.getChat() : null;
    if (await isAdminOrOwner(msg, chat)) return false;
  } catch (_) {
    // Gagal verifikasi admin: tetap moderasi (aman).
  }

  await kirimPeringatan(msg, chatId, sender, reason, cfg.warnMessage);

  let deleted = false;
  try {
    if (typeof msg.delete === 'function') {
      await msg.delete(true);
      deleted = true;
    }
  } catch (err) {
    console.error('Gagal menghapus pesan moderasi:', err.message);
  }

  // Riwayat audit untuk dashboard: siapa, di grup mana, alasan, isi singkat.
  try {
    stats.recordModeration();
    moderationLog.add({
      at: new Date().toISOString(),
      chatId,
      sender,
      reason,
      text: body.slice(0, 300),
      deleted,
    });
  } catch (err) {
    console.error('Gagal mencatat riwayat moderasi:', err.message);
  }

  return true;
}

module.exports = {
  LINK_RE,
  parseWhitelist,
  hostOf,
  findLink,
  trackSpam,
  resetSpamTracker,
  renderWarn,
  handle,
};
