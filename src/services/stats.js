const fs = require('fs');
const path = require('path');
const { writeJsonAtomic } = require('./jsonFile');

const FILE = path.join(__dirname, '..', '..', 'data', 'stats.json');

function tanggal() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function emptyEvents() {
  return { commands: {}, moderation: 0, aiOk: 0, aiFail: 0, sendErrors: 0 };
}

function normalizeEvents(source) {
  const src = source && typeof source === 'object' && !Array.isArray(source) ? source : {};
  const commands = {};
  if (src.commands && typeof src.commands === 'object' && !Array.isArray(src.commands)) {
    for (const [name, count] of Object.entries(src.commands)) {
      const jumlah = Math.trunc(Number(count));
      if (!name || !Number.isFinite(jumlah) || jumlah <= 0) continue;
      commands[String(name).slice(0, 60)] = jumlah;
    }
  }
  const count = (value) => {
    const num = Math.trunc(Number(value));
    return Number.isFinite(num) && num > 0 ? num : 0;
  };
  return {
    commands,
    moderation: count(src.moderation),
    aiOk: count(src.aiOk),
    aiFail: count(src.aiFail),
    sendErrors: count(src.sendErrors),
  };
}

function emptyData() {
  return { chats: {}, days: {}, names: {}, total: 0, events: emptyEvents() };
}

function load() {
  let parsed = {};
  try {
    parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch (_) {
    return emptyData();
  }

  // Migrasi format lama: { [chatId]: { [senderId]: count } }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return emptyData();
  }
  if (!parsed.chats) {
    const chats = parsed;
    const total = Object.values(chats).reduce(
      (sum, senders) => sum + Object.values(senders || {}).reduce((a, b) => a + b, 0),
      0
    );
    return { chats, days: {}, names: {}, total, events: emptyEvents() };
  }

  return {
    chats: parsed.chats && typeof parsed.chats === 'object' ? parsed.chats : {},
    days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
    names: parsed.names && typeof parsed.names === 'object' ? parsed.names : {},
    total: Number(parsed.total) || 0,
    events: normalizeEvents(parsed.events),
  };
}

let data = load();
let dirty = false;

function setName(id, name) {
  if (!id || !name) return;
  const clean = String(name).trim();
  if (!clean || clean === String(id).split('@')[0]) return;
  if (data.names[id] !== clean) {
    data.names[id] = clean;
    dirty = true;
  }
}

function hasName(id) {
  return Boolean(id && data.names[id]);
}

function record(msg) {
  const chatId = msg.from;
  const sender = msg.author || msg.from;
  if (!data.chats[chatId]) data.chats[chatId] = {};
  data.chats[chatId][sender] = (data.chats[chatId][sender] || 0) + 1;
  data.total += 1;

  // Nama pengirim di-cache dari getContact() di messageHandler (notifyName tidak tersedia di ww.js 1.34).
  const today = tanggal();
  data.days[today] = (data.days[today] || 0) + 1;
  dirty = true;
}

function countUniqueSenders(chats) {
  const unique = new Set();
  for (const senders of Object.values(chats)) {
    for (const id of Object.keys(senders || {})) unique.add(id);
  }
  return unique.size;
}

function topFrom(chats, limit) {
  const gabungan = {};
  for (const senders of Object.values(chats)) {
    for (const [id, jumlah] of Object.entries(senders || {})) {
      gabungan[id] = (gabungan[id] || 0) + jumlah;
    }
  }
  return Object.entries(gabungan).sort((a, b) => b[1] - a[1]).slice(0, limit);
}

function recordCommand(name) {
  const key = String(name || '').trim().toLowerCase().slice(0, 60);
  if (!key) return;
  data.events.commands[key] = (data.events.commands[key] || 0) + 1;
  dirty = true;
}

function recordModeration() {
  data.events.moderation += 1;
  dirty = true;
}

function recordAi(ok) {
  if (ok) data.events.aiOk += 1;
  else data.events.aiFail += 1;
  dirty = true;
}

function recordSendError() {
  data.events.sendErrors += 1;
  dirty = true;
}

function groupsTop(chats, limit) {
  return Object.entries(chats)
    .filter(([id]) => isGroupChat(id))
    .map(([id, senders]) => ({
      id,
      messages: Object.values(senders || {}).reduce((sum, count) => sum + (Number(count) || 0), 0),
      senders: Object.keys(senders || {}).length,
    }))
    .filter((item) => item.messages > 0)
    .sort((a, b) => b.messages - a.messages)
    .slice(0, limit);
}

function daysFrom(days, limit) {
  return Object.entries(days)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-limit)
    .map(([date, count]) => ({ date, count }));
}

function top(chatId, limit = 5) {
  return Object.entries(data.chats[chatId] || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

function isGroupChat(id) {
  return String(id || '').endsWith('@g.us');
}

// Dibaca ulang dari file agar dashboard melihat data terbaru yang ditulis proses bot.
function summary() {
  const fresh = load();
  const topSenders = topFrom(fresh.chats, 8);
  const senderNames = {};
  for (const [id] of topSenders) {
    if (fresh.names[id]) senderNames[id] = fresh.names[id];
  }
  return {
    total: fresh.total,
    today: fresh.days[tanggal()] || 0,
    groups: Object.keys(fresh.chats).filter(isGroupChat).length,
    totalSenders: countUniqueSenders(fresh.chats),
    senders: topSenders,
    senderNames,
    days: daysFrom(fresh.days, 14),
    groupsTop: groupsTop(fresh.chats, 8),
    topCommands: Object.entries(fresh.events.commands)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8),
    events: fresh.events,
  };
}

// Ringkasan di-cache berdasarkan mtime+ukuran file agar polling 2 detik tidak
// membaca dan mem-parse seluruh stats.json berulang kali.
let summaryCacheKey = null;
let summaryCacheValue = null;

function summaryCached() {
  let key = 'missing';
  try {
    const stat = fs.statSync(FILE);
    key = `${stat.mtimeMs}:${stat.size}`;
  } catch (_) {}
  if (key === summaryCacheKey && summaryCacheValue) return summaryCacheValue;
  summaryCacheValue = summary();
  summaryCacheKey = key;
  return summaryCacheValue;
}

function exportData() {
  return load();
}

// Isi statistik di memori proses ini (termasuk event yang belum di-flush).
function snapshot() {
  return JSON.parse(JSON.stringify(data));
}

function replace(imported, writeToDisk = true) {
  if (!imported || typeof imported !== 'object') return;
  const baru = {
    chats: imported.chats && typeof imported.chats === 'object' ? imported.chats : {},
    days: imported.days && typeof imported.days === 'object' ? imported.days : {},
    names: imported.names && typeof imported.names === 'object' ? imported.names : {},
    total: Number(imported.total) || 0,
    events: normalizeEvents(imported.events),
  };
  if (writeToDisk) writeJsonAtomic(FILE, baru);
  data = baru;
  dirty = false;
}

function flush() {
  if (!dirty) return;
  writeJsonAtomic(FILE, data);
  dirty = false;
}

// Penulisan berkala hanya dilakukan proses bot (lihat src/client.js), agar
// proses dashboard yang hanya membaca tidak menimpa statistik terbaru.
module.exports = {
  FILE,
  record,
  setName,
  hasName,
  top,
  summary,
  summaryCached,
  exportData,
  snapshot,
  replace,
  flush,
  recordCommand,
  recordModeration,
  recordAi,
  recordSendError,
  normalizeEvents,
};
