const fs = require('fs');
const path = require('path');
const { writeJsonAtomic } = require('./jsonFile');

const FILE = path.join(__dirname, '..', '..', 'data', 'moderation-log.json');
const MAX_ENTRIES = 200;

function clean(value, max) {
  return String(value ?? '').replace(/\0/g, '').trim().slice(0, max);
}

function sanitize(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const at = Number.isFinite(Date.parse(entry.at)) ? new Date(entry.at).toISOString() : new Date().toISOString();
  const chatId = clean(entry.chatId, 120);
  if (!chatId) return null;
  return {
    at,
    chatId,
    sender: clean(entry.sender, 120),
    reason: clean(entry.reason, 200),
    text: clean(entry.text, 300),
    deleted: entry.deleted === true,
  };
}

function readAll() {
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed.map(sanitize).filter(Boolean) : [];
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Gagal membaca riwayat moderasi:', err.message);
    return [];
  }
}

function add(entry) {
  const item = sanitize(entry);
  if (!item) return null;
  const daftar = readAll();
  daftar.push(item);
  const trimmed = daftar.slice(-MAX_ENTRIES);
  writeJsonAtomic(FILE, trimmed);
  return item;
}

function clear() {
  writeJsonAtomic(FILE, []);
}

// Dipakai restore/test agar isi riwayat tidak hilang diam-diam.
function replaceAll(items) {
  const daftar = Array.isArray(items) ? items.map(sanitize).filter(Boolean) : [];
  writeJsonAtomic(FILE, daftar.slice(-MAX_ENTRIES));
  return daftar;
}

module.exports = { FILE, MAX_ENTRIES, readAll, add, clear, replaceAll };
