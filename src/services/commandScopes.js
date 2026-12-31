const fs = require('fs');
const path = require('path');
const { writeJsonAtomic } = require('./jsonFile');

const FILE = path.join(__dirname, '..', '..', 'data', 'command-scopes.json');
const SCOPES = ['all', 'private', 'group'];
const SCOPE_LABELS = {
  all: 'Semua chat',
  private: 'Hanya pesan pribadi',
  group: 'Hanya grup',
};

// Perintah bawaan yang sejak awal hanya masuk akal di dalam grup.
const DEFAULT_GROUP_ONLY = new Set(['group', 'admin', 'tagall']);

function defaultScope(name) {
  return DEFAULT_GROUP_ONLY.has(String(name || '').toLowerCase()) ? 'group' : 'all';
}

function sanitizeName(name) {
  const key = String(name || '').trim().toLowerCase();
  return /^[a-z0-9_-]+$/.test(key) ? key : '';
}

function sanitizeScope(scope) {
  return SCOPES.includes(scope) ? scope : '';
}

function readRaw() {
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Gagal membaca pengaturan tampilan perintah:', err.message);
  }

  const hasil = Object.create(null);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return hasil;
  for (const [rawName, rawScope] of Object.entries(parsed)) {
    const name = sanitizeName(rawName);
    const scope = sanitizeScope(rawScope);
    if (name && scope) hasil[name] = scope;
  }
  return hasil;
}

function writeAll(values) {
  const hasil = Object.create(null);
  if (values && typeof values === 'object' && !Array.isArray(values)) {
    for (const [rawName, rawScope] of Object.entries(values)) {
      const name = sanitizeName(rawName);
      const scope = sanitizeScope(rawScope);
      if (name && scope) hasil[name] = scope;
    }
  }
  writeJsonAtomic(FILE, hasil);
  return hasil;
}

function getScope(name) {
  const key = sanitizeName(name);
  if (!key) return 'all';
  return readRaw()[key] || defaultScope(key);
}

// Menyimpan pilihan tampilan perintah. Bila builtInNames diberikan sebagai
// objek non-kosong, hanya nama yang ada di dalamnya yang boleh disimpan;
// tanpa itu semua nama diterima (builtIns saat ini kosong — semua perintah
// berasal dari dashboard).
function setScope(name, scope, builtInNames) {
  const key = sanitizeName(name);
  const value = sanitizeScope(scope);
  if (!key || !value) return null;
  const daftarBawaan = builtInNames && typeof builtInNames === 'object'
    ? Object.keys(builtInNames)
    : null;
  if (daftarBawaan && daftarBawaan.length && !Object.hasOwn(builtInNames, key)) return null;
  const semua = readRaw();
  semua[key] = value;
  writeJsonAtomic(FILE, semua);
  return value;
}

function allowedIn(name, isGroup) {
  const scope = getScope(name);
  if (scope === 'all') return true;
  return isGroup ? scope === 'group' : scope === 'private';
}

module.exports = {
  FILE,
  SCOPES,
  SCOPE_LABELS,
  defaultScope,
  readRaw,
  writeAll,
  getScope,
  setScope,
  allowedIn,
};
