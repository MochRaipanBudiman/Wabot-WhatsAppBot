const groupAccess = require('./groupAccess');
const effective = require('./effective');
const { nama } = require('./contact');

const MAX_RECIPIENTS = 50;
const MAX_MESSAGE = 4000;
const DEDUP_MS = 10 * 60 * 1000;
const recent = new Map();

function cleanIds(ids) {
  if (!Array.isArray(ids)) return [];
  const hasil = [];
  const unik = new Set();
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim();
    if (!id || unik.has(id)) continue;
    if (!/@(c\.us|lid)$/.test(id)) continue;
    unik.add(id);
    hasil.push(id);
    if (hasil.length >= MAX_RECIPIENTS) break;
  }
  return hasil;
}

function phoneOf(id) {
  return String(id || '').split('@')[0].replace(/\D/g, '');
}

// WhatsApp kadang mengirim @lid, bukan nomor. Ubah ke nomor telepon agar
// sambutan bisa menyebut member sebagai @628xxxx.
async function resolvePhones(recipients, client) {
  const phones = new Map();
  for (const id of recipients) {
    if (id.endsWith('@c.us')) phones.set(id, phoneOf(id));
  }

  if (typeof client.getContactLidAndPhone === 'function') {
    try {
      const mapped = await client.getContactLidAndPhone(recipients);
      for (const entry of Array.isArray(mapped) ? mapped : []) {
        if (!entry) continue;
        const pn = String(entry.pn || '');
        const pnId = pn ? (pn.endsWith('@c.us') ? pn : `${phoneOf(pn)}@c.us`) : '';
        const nomor = phoneOf(pnId);
        if (!nomor) continue;
        if (entry.lid) phones.set(entry.lid, nomor);
        if (pnId) phones.set(pnId, nomor);
      }
    } catch (_) {
      // Fallback ke nomor yang ada di ID.
    }
  }

  return phones;
}

function mentionJids(recipients, phones) {
  const hasil = [];
  const unik = new Set();
  for (const id of recipients) {
    const nomor = phones.get(id);
    // Jika nomor LID tidak bisa dipetakan, tetap tag JID aslinya. Jangan
    // mengarang ...@c.us dari potongan angka LID.
    const jid = nomor ? `${nomor}@c.us` : id;
    if (!jid || unik.has(jid)) continue;
    unik.add(jid);
    hasil.push(jid);
  }
  return hasil;
}

function render(template, ctx) {
  const variables = {
    '{mention}': ctx.mention || '',
    '{phone}': ctx.phone || '',
    '{sender}': ctx.sender || '',
    '{group}': ctx.group || '',
    '{rules}': ctx.rules || '',
    '{prefix}': ctx.prefix || '!',
    '{count}': String(ctx.count ?? ''),
    '{time}': new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
  };

  return Object.entries(variables).reduce(
    (text, [key, value]) => text.split(key).join(value),
    String(template || '')
  );
}

function dedupKey(chatId, recipients) {
  return `${chatId}|${recipients.join(',')}`;
}

function pruneRecent(now) {
  for (const [key, time] of recent) {
    if (now - time > DEDUP_MS) recent.delete(key);
  }
}

// Hanya memeriksa, tidak menandai. Penanda baru disimpan setelah pesan benar-benar
// terkirim, agar kegagalan kirim bisa dicoba ulang dan tidak hilang 10 menit.
function sudahDikirim(chatId, recipients, now = Date.now()) {
  pruneRecent(now);
  const terakhir = recent.get(dedupKey(chatId, recipients));
  return Boolean(terakhir && now - terakhir < DEDUP_MS);
}

function tandaiTerkirim(chatId, recipients, now = Date.now()) {
  recent.set(dedupKey(chatId, recipients), now);
}

function resetDedup() {
  recent.clear();
}

async function handleGroupJoin(notification, client) {
  if (!notification || !client || typeof client.sendMessage !== 'function') return false;

  const chatId = String(notification.chatId || '');
  if (!chatId.endsWith('@g.us')) return false;
  if (!groupAccess.isAllowed(chatId)) return false;
  if (effective.getWelcomeEnabled(chatId) !== true) return false;

  const template = effective.getWelcomeMessage(chatId);
  if (!String(template || '').trim()) return false;

  const recipients = cleanIds(notification.recipientIds);
  if (!recipients.length) return false;
  if (sudahDikirim(chatId, recipients)) return false;

  let chat = null;
  try {
    if (typeof notification.getChat === 'function') chat = await notification.getChat();
  } catch (_) {}
  if (!chat && typeof client.getChatById === 'function') {
    try { chat = await client.getChatById(chatId); } catch (_) {}
  }

  const phones = await resolvePhones(recipients, client);
  const daftarPhone = recipients.map((id) => phones.get(id) || phoneOf(id)).filter(Boolean);
  const daftarNama = await Promise.all(recipients.map((id) => nama(id)));
  const sender = [...new Set(daftarNama.filter(Boolean))].join(', ');

  const teks = render(template, {
    mention: daftarPhone.map((nomor) => `@${nomor}`).join(' '),
    phone: daftarPhone.join(', '),
    sender,
    group: chat && chat.name ? chat.name : chatId.split('@')[0],
    rules: effective.getRules(chatId),
    prefix: effective.getPrefix(chatId),
    count: chat && Array.isArray(chat.participants) ? chat.participants.length : '',
  }).slice(0, MAX_MESSAGE);

  await client.sendMessage(chatId, teks, { mentions: mentionJids(recipients, phones) });
  tandaiTerkirim(chatId, recipients);
  return true;
}

module.exports = {
  cleanIds,
  phoneOf,
  resolvePhones,
  mentionJids,
  render,
  handleGroupJoin,
  sudahDikirim,
  tandaiTerkirim,
  resetDedup,
  MAX_MESSAGE,
};
