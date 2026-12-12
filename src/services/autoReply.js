const fs = require('fs');
const path = require('path');
const { render } = require('../commands/custom');
const effective = require('./effective');
const { getSenderName } = require('./contact');
const groupContent = require('./groupContent');
const { writeJsonAtomic } = require('./jsonFile');

const FILE = path.join(__dirname, '..', '..', 'data', 'auto-replies.json');

function readAutoRaw() {
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Gagal membaca auto-reply:', err.message);
    return [];
  }
}

function writeAutoRaw(items) {
  writeJsonAtomic(FILE, items);
}

function cocok(body, item) {
  const teks = String(body || '').toLowerCase();
  const kata = String(item.keyword || '').toLowerCase();
  if (!kata) return false;

  switch (item.match) {
    case 'exact': return teks === kata;
    case 'starts': return teks.startsWith(kata);
    default: return teks.includes(kata);
  }
}

function targetCocok(msg, item) {
  const scope = item.scope || 'all';
  const from = String(msg?.from || '');
  const isGroup = from.endsWith('@g.us');

  if (scope === 'all') return true;
  if (scope === 'private') return !isGroup;
  if (scope === 'groups') return isGroup;
  if (scope === 'selected') {
    const targets = Array.isArray(item.targets) ? item.targets : [];
    if (!targets.length) return false;
    return isGroup ? targets.includes(from) : targets.includes('private');
  }
  return true;
}

// Mengembalikan aturan pertama yang cocok sebagai { text, image }, atau null.
async function findReplyFull(body, msg) {
  const args = String(body || '').trim().split(/\s+/);
  // Aturan grup didahulukan, lalu aturan global.
  for (const item of [...groupContent.readAuto(msg?.from), ...readAutoRaw()]) {
    if (item.enabled === false || !targetCocok(msg, item) || !cocok(body, item)) continue;
    const replyText = String(item.reply || '');
    const senderName = replyText.includes('{sender}') ? await getSenderName(msg) : '';
    const text = replyText ? render(replyText, msg, args, effective.getPrefix(msg.from), senderName) : '';
    const image = String(item.image || '');
    if (!text && !image) continue;
    return { text, image };
  }
  return null;
}

// Kompatibilitas: pemanggil lama hanya butuh teks.
async function findReply(body, msg) {
  const hasil = await findReplyFull(body, msg);
  return hasil ? hasil.text : null;
}

module.exports = { FILE, readAutoRaw, writeAutoRaw, targetCocok, findReply, findReplyFull };
