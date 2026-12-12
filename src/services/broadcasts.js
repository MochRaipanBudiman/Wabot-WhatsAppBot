const fs = require('fs');
const path = require('path');
const { writeJsonAtomic } = require('./jsonFile');
const media = require('./media');

const FILE = path.join(__dirname, '..', '..', 'data', 'broadcasts.json');
const RETRY_BACKOFF_MS = 3 * 60 * 1000;

function readAll() {
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Gagal membaca broadcast:', err.message);
    return [];
  }
}

function writeAll(items) {
  writeJsonAtomic(FILE, items);
}

function jakarta(dateObj = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(dateObj);

  const get = (type) => parts.find((p) => p.type === type)?.value;
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

function parseWibOnce(value) {
  const str = String(value || '').trim();
  if (!str) return NaN;

  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    return Date.parse(str);
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(str);
  if (!match) return NaN;

  const [, yStr, mStr, dStr, hhStr, mmStr, ssStr = '00'] = match;
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const hour = Number(hhStr);
  const minute = Number(mmStr);
  const second = Number(ssStr);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return NaN;
  }

  const probe = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return NaN;
  }

  return Date.parse(`${yStr}-${mStr}-${dStr}T${hhStr}:${mmStr}:${ssStr}+07:00`);
}

function isValidChatId(value) {
  if (value === 'all') return true;
  return /^[^\s@]+@(g\.us|c\.us|lid)$/.test(String(value || ''));
}

function validate(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { error: 'Payload broadcast tidak valid.' };
  }

  const name = String(payload.name || '').trim();
  const message = String(payload.message || '').trim();
  // Gambar opsional; pesan boleh kosong bila gambar diisi.
  const image = media.normalizeName(payload.image);
  if (!name) return { error: 'Nama broadcast wajib diisi.' };
  if (!message && !image) return { error: 'Pesan atau gambar wajib diisi.' };

  const type = ['daily', 'interval', 'once'].includes(payload.type) ? payload.type : 'daily';
  const value = String(payload.value || '').trim();
  if (type === 'daily' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return { error: 'Jam harian harus format HH:mm (00:00–23:59).' };
  }
  if (type === 'interval' && (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 10080)) {
    return { error: 'Interval harus bilangan bulat antara 1 sampai 10080 menit.' };
  }
  if (type === 'once' && !Number.isFinite(parseWibOnce(value))) {
    return { error: 'Tanggal sekali jalan tidak valid (format: YYYY-MM-DDTHH:mm WIB).' };
  }

  const chatId = String(payload.chatId || '').trim() || 'all';
  if (!isValidChatId(chatId)) {
    return { error: 'Target broadcast tidak valid. Gunakan "all" atau ID WhatsApp seperti 120363...@g.us.' };
  }

  return {
    value: {
      name,
      message,
      ...(image ? { image } : {}),
      chatId,
      type,
      value,
      enabled: payload.enabled !== false && payload.enabled !== 'false',
    },
  };
}

function isDue(item, now, wib) {
  if (!item || !item.enabled) return false;
  if (item.lastErrorAt && now.getTime() - Date.parse(item.lastErrorAt) < RETRY_BACKOFF_MS) {
    return false;
  }

  if (item.type === 'daily') {
    return wib.time >= item.value && item.lastRunDate !== wib.date;
  }
  if (item.type === 'interval') {
    const menit = Number(item.value);
    return !item.lastRun || now.getTime() - Date.parse(item.lastRun) >= menit * 60000;
  }
  if (item.type === 'once') {
    const targetMs = parseWibOnce(item.value);
    return !item.sent && Number.isFinite(targetMs) && now.getTime() >= targetMs;
  }
  return false;
}

function findDue(pendingIds = new Set()) {
  const items = readAll();
  const now = new Date();
  const wib = jakarta(now);
  return items.filter((item) => !pendingIds.has(item.id) && isDue(item, now, wib));
}

function markRan(id) {
  const items = readAll();
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return null;

  const now = new Date();
  const item = items[index];
  item.lastRun = now.toISOString();
  delete item.lastErrorAt;
  delete item.failedTargets;

  if (item.type === 'daily') {
    item.lastRunDate = jakarta(now).date;
  } else if (item.type === 'once') {
    item.sent = true;
    item.enabled = false;
  }

  writeAll(items);
  return item;
}

function markFailed(id) {
  const items = readAll();
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return null;

  items[index].lastErrorAt = new Date().toISOString();
  writeAll(items);
  return items[index];
}

// Sebagian target gagal: simpan daftar gagal dan jangan tandai broadcast selesai.
function markPartial(id, failedTargets) {
  const items = readAll();
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return null;

  const item = items[index];
  const failed = [...new Set(
    [...(Array.isArray(item.failedTargets) ? item.failedTargets : []), ...failedTargets]
      .map((target) => String(target || '').trim())
      .filter(Boolean)
  )];
  item.failedTargets = failed;
  item.lastErrorAt = new Date().toISOString();
  item.sent = false;
  item.enabled = true;
  writeAll(items);
  return item;
}

// Kompatibilitas mundur jika dipanggil langsung.
function checkDue() {
  const items = readAll();
  const now = new Date();
  const wib = jakarta(now);
  const due = [];
  let changed = false;

  for (const item of items) {
    if (!isDue(item, now, wib)) continue;
    if (item.type === 'daily') item.lastRunDate = wib.date;
    if (item.type === 'once') {
      item.sent = true;
      item.enabled = false;
    }
    item.lastRun = now.toISOString();
    delete item.lastErrorAt;
    due.push(item);
    changed = true;
  }

  if (changed) writeAll(items);
  return due;
}

module.exports = {
  FILE,
  readAll,
  writeAll,
  validate,
  findDue,
  markRan,
  markFailed,
  markPartial,
  isValidChatId,
  checkDue,
  jakarta,
  parseWibOnce,
};
