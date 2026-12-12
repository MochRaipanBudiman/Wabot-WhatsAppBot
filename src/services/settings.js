const fs = require('fs');
const path = require('path');
const { writeJsonAtomic } = require('./jsonFile');
const quietHours = require('./quietHours');

const FILE = path.join(__dirname, '..', '..', 'data', 'settings.json');
const MAX_ADMIN_ONLY = 50;
const MAX_IGNORED = 100;

const DEFAULTS = {
  rules: 'Aturan grup:\n1. Saling menghormati\n2. Dilarang spam\n3. Gunakan perintah dengan bijak',
  tagallAdminOnly: false,
  welcomeEnabled: false,
  welcomeMessage: '👋 Selamat datang {mention} di *{group}*!\n\n{rules}',
  // Moderasi grup (hanya berlaku di grup; admin & owner tidak dimoderasi).
  moderationEnabled: false,
  antiLinkEnabled: false,
  antiSpamEnabled: false,
  antiSpamMax: 5,
  antiSpamWindow: 10,
  linkWhitelist: '',
  moderationWarnMessage: '⚠️ {mention} pesanmu dihapus otomatis: {reason}.',
  // Perintah yang hanya boleh dipakai admin grup (atau owner).
  adminOnlyCommands: [],
  // Jam tenang (WIB): auto-reply & AI berhenti, broadcast ditunda.
  quietHoursEnabled: false,
  quietStart: quietHours.DEFAULT_START,
  quietEnd: quietHours.DEFAULT_END,
  // Nomor/JID yang tidak dihitung, tidak dimoderasi, dan tidak dibalas.
  ignoredNumbers: '',
  // Batas laju; 0 berarti mati.
  commandCooldownSeconds: 0,
  tagallCooldownSeconds: 60,
  autoReplyCooldownMinutes: 0,
};

function readSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Gagal membaca pengaturan:', err.message);
    return { ...DEFAULTS };
  }
}

function toBool(value) {
  return value === true || value === 'true' || value === 'on';
}

function clampInt(value, fallback, min, max) {
  const num = Math.trunc(Number(value));
  if (!Number.isFinite(num)) return fallback;
  return Math.min(Math.max(num, min), max);
}

// "!Tagall, menu" -> ['tagall', 'menu']; simbol prefix dibuang agar pengguna
// boleh mengetik nama perintah seperti yang dipakai di chat.
function normalizeCommandList(value) {
  const list = Array.isArray(value) ? value : String(value ?? '').split(/[\s,;]+/);
  const hasil = [];
  const unik = new Set();
  for (const raw of list) {
    const name = String(raw || '').trim().toLowerCase().replace(/^[!./#]+/, '');
    if (!/^[a-z0-9_-]+$/.test(name) || unik.has(name)) continue;
    unik.add(name);
    hasil.push(name);
    if (hasil.length >= MAX_ADMIN_ONLY) break;
  }
  return hasil;
}

// Menerima "+62 812-3456", "6281234567890", atau JID seperti 120363...@g.us.
function parseIgnoredList(value) {
  // Dipisah koma/titik koma saja, agar nomor seperti "+62 812-3456" tetap utuh.
  const list = Array.isArray(value) ? value : String(value ?? '').split(/[,;\r\n]+/);
  const hasil = [];
  const unik = new Set();
  for (const raw of list) {
    const item = String(raw || '').trim();
    if (!item) continue;

    let entry = '';
    if (/^[^\s@]+@(g\.us|c\.us|lid)$/i.test(item)) {
      entry = item;
    } else {
      const digits = item.replace(/\D/g, '');
      if (digits.length >= 6 && digits.length <= 15) entry = digits;
    }

    if (!entry || unik.has(entry)) continue;
    unik.add(entry);
    hasil.push(entry);
    if (hasil.length >= MAX_IGNORED) break;
  }
  return hasil;
}

function writeSettings(values) {
  const input = values && typeof values === 'object' ? values : {};
  const data = {
    rules: String(input.rules ?? DEFAULTS.rules),
    tagallAdminOnly: toBool(input.tagallAdminOnly),
    welcomeEnabled: toBool(input.welcomeEnabled),
    welcomeMessage: String(input.welcomeMessage ?? DEFAULTS.welcomeMessage).slice(0, 4000),
    moderationEnabled: toBool(input.moderationEnabled),
    antiLinkEnabled: toBool(input.antiLinkEnabled),
    antiSpamEnabled: toBool(input.antiSpamEnabled),
    antiSpamMax: clampInt(input.antiSpamMax, DEFAULTS.antiSpamMax, 2, 50),
    antiSpamWindow: clampInt(input.antiSpamWindow, DEFAULTS.antiSpamWindow, 2, 300),
    linkWhitelist: String(input.linkWhitelist ?? DEFAULTS.linkWhitelist).slice(0, 2000),
    moderationWarnMessage: String(
      input.moderationWarnMessage ?? DEFAULTS.moderationWarnMessage
    ).slice(0, 1000),
    adminOnlyCommands: normalizeCommandList(input.adminOnlyCommands),
    quietHoursEnabled: toBool(input.quietHoursEnabled),
    quietStart: quietHours.normalizeTime(input.quietStart, DEFAULTS.quietStart),
    quietEnd: quietHours.normalizeTime(input.quietEnd, DEFAULTS.quietEnd),
    ignoredNumbers: parseIgnoredList(input.ignoredNumbers).join(', '),
    commandCooldownSeconds: clampInt(input.commandCooldownSeconds, DEFAULTS.commandCooldownSeconds, 0, 300),
    tagallCooldownSeconds: clampInt(input.tagallCooldownSeconds, DEFAULTS.tagallCooldownSeconds, 0, 3600),
    autoReplyCooldownMinutes: clampInt(input.autoReplyCooldownMinutes, DEFAULTS.autoReplyCooldownMinutes, 0, 1440),
  };
  writeJsonAtomic(FILE, data);
  return data;
}

module.exports = {
  FILE,
  DEFAULTS,
  MAX_ADMIN_ONLY,
  MAX_IGNORED,
  readSettings,
  writeSettings,
  normalizeCommandList,
  parseIgnoredList,
};
