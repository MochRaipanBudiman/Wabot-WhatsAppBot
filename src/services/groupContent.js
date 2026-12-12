const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { writeJsonAtomic } = require('./jsonFile');
const media = require('./media');

const COMMANDS_FILE = path.join(__dirname, '..', '..', 'data', 'group-commands.json');
const AUTO_FILE = path.join(__dirname, '..', '..', 'data', 'group-auto-replies.json');
const MAX_ITEMS = 100;

function validGroupId(id) {
  return /^\d+@g\.us$/.test(String(id || ''));
}

function readMap(file) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const aman = Object.create(null);
    for (const [key, value] of Object.entries(parsed)) {
      if (!validGroupId(key) || !Array.isArray(value)) continue;
      aman[key] = value;
    }
    return aman;
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Gagal membaca konten grup:', err.message);
    return {};
  }
}

function writeMap(file, map) {
  writeJsonAtomic(file, map);
}

function readCommands(id) {
  if (!validGroupId(id)) return [];
  const daftar = readMap(COMMANDS_FILE)[id] || [];
  return daftar.filter((item) => item && typeof item === 'object');
}

function sanitizeCommands(items) {
  return (Array.isArray(items) ? items : []).slice(0, MAX_ITEMS).map((item) => ({
    name: String(item?.name || '').trim().toLowerCase(),
    description: String(item?.description || 'Perintah khusus grup').trim(),
    reply: String(item?.reply || '').trim(),
    enabled: item?.enabled !== false && item?.enabled !== 'false',
  })).filter((item) => /^[a-z0-9_-]+$/.test(item.name) && item.reply);
}

function writeCommands(id, items) {
  if (!validGroupId(id)) return [];
  const daftar = sanitizeCommands(items);
  const semua = readMap(COMMANDS_FILE);
  semua[id] = daftar;
  writeMap(COMMANDS_FILE, semua);
  return daftar;
}

function readAuto(id) {
  if (!validGroupId(id)) return [];
  const daftar = readMap(AUTO_FILE)[id] || [];
  return daftar.filter((item) => item && typeof item === 'object');
}

// ID harus unik per grup: toggle/edit/hapus dari dashboard memakai ID, jadi
// ID kembar membuat hanya item pertama yang terkena.
function newAutoId() {
  return `ga-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
}

function sanitizeAuto(items, id = '') {
  const terpakai = new Set();
  return (Array.isArray(items) ? items : []).slice(0, MAX_ITEMS).map((item) => {
    let itemId = typeof item?.id === 'string' && item.id ? item.id : '';
    // Beri ID baru untuk item tanpa ID maupun ID duplikat (mis. backup lama).
    if (!itemId || terpakai.has(itemId)) itemId = newAutoId();
    while (terpakai.has(itemId)) itemId = newAutoId();
    terpakai.add(itemId);
    const image = media.normalizeName(item?.image);
    return {
      id: itemId,
      keyword: String(item?.keyword || '').trim().toLowerCase(),
      reply: String(item?.reply || '').trim(),
      ...(image ? { image } : {}),
      match: ['contains', 'exact', 'starts'].includes(item?.match) ? item.match : 'contains',
      enabled: item?.enabled !== false && item?.enabled !== 'false',
      // Auto-reply grup selalu terikat pada grupnya sendiri.
      scope: 'selected',
      targets: id ? [id] : (Array.isArray(item?.targets) ? item.targets : []),
    };
  }).filter((item) => item.keyword && (item.reply || item.image));
}

function writeAuto(id, items) {
  if (!validGroupId(id)) return [];
  const daftar = sanitizeAuto(items, id);
  const semua = readMap(AUTO_FILE);
  semua[id] = daftar;
  writeMap(AUTO_FILE, semua);
  return daftar;
}

module.exports = {
  COMMANDS_FILE,
  AUTO_FILE,
  MAX_ITEMS,
  validGroupId,
  readMap,
  writeMap,
  sanitizeCommands,
  sanitizeAuto,
  readCommands,
  writeCommands,
  readAuto,
  writeAuto,
};
