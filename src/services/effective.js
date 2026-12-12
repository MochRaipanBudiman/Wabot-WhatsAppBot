const config = require('../config');
const groupSettings = require('./groupSettings');
const settings = require('./settings');
const quietHours = require('./quietHours');

function chatId(msg) {
  return msg && msg.from ? msg.from : '';
}

function getPrefix(id) {
  return groupSettings.get(id).prefix || config.prefix;
}

function getRules(id) {
  return groupSettings.get(id).rules || settings.readSettings().rules;
}

function getTagallAdminOnly(id) {
  const override = groupSettings.get(id).tagallAdminOnly;
  if (typeof override === 'boolean') return override;
  return settings.readSettings().tagallAdminOnly;
}

function getWelcomeEnabled(id) {
  const override = groupSettings.get(id).welcomeEnabled;
  if (typeof override === 'boolean') return override;
  return settings.readSettings().welcomeEnabled === true;
}

function getWelcomeMessage(id) {
  const override = groupSettings.get(id).welcomeMessage;
  if (typeof override === 'string' && override.trim()) return override;
  return settings.readSettings().welcomeMessage;
}

function pickBool(grup, key, fallback) {
  return typeof grup[key] === 'boolean' ? grup[key] : fallback;
}

// Satu kali baca file untuk semua nilai moderasi yang dipakai per pesan.
function getModerationConfig(id) {
  const global = settings.readSettings();
  const grup = groupSettings.get(id) || {};
  return {
    enabled: pickBool(grup, 'moderationEnabled', global.moderationEnabled === true),
    antiLink: pickBool(grup, 'antiLinkEnabled', global.antiLinkEnabled === true),
    antiSpam: pickBool(grup, 'antiSpamEnabled', global.antiSpamEnabled === true),
    max: Number(global.antiSpamMax) || settings.DEFAULTS.antiSpamMax,
    windowSec: Number(global.antiSpamWindow) || settings.DEFAULTS.antiSpamWindow,
    linkWhitelist: global.linkWhitelist || '',
    warnMessage: global.moderationWarnMessage || settings.DEFAULTS.moderationWarnMessage,
  };
}

// Perintah yang hanya boleh dipakai admin grup. Override grup menang atas
// daftar global; daftar kosong berarti tidak ada perintah yang dibatasi.
function getAdminOnlyCommands(id) {
  const override = groupSettings.get(id)?.adminOnlyCommands;
  if (Array.isArray(override)) return settings.normalizeCommandList(override);
  return settings.normalizeCommandList(settings.readSettings().adminOnlyCommands);
}

function getQuietHours() {
  return quietHours.config(settings.readSettings());
}

function isQuietNow(now = new Date()) {
  return quietHours.isActive(settings.readSettings(), now);
}

function getRateLimits() {
  const global = settings.readSettings();
  const angka = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
  return {
    commandSeconds: angka(global.commandCooldownSeconds),
    tagallSeconds: angka(global.tagallCooldownSeconds),
    autoReplyMinutes: angka(global.autoReplyCooldownMinutes),
  };
}

// Nomor telepon atau JID grup yang diabaikan sepenuhnya oleh handler.
function isIgnored(chatId, sender) {
  const daftar = settings.parseIgnoredList(settings.readSettings().ignoredNumbers);
  if (!daftar.length) return false;

  const ids = [chatId, sender].filter(Boolean).map((item) => String(item));
  const phones = ids
    .map((item) => item.split('@')[0].replace(/\D/g, ''))
    .filter((phone) => phone.length >= 6);

  return daftar.some((entry) => ids.includes(entry) || phones.includes(entry));
}

module.exports = {
  chatId,
  getPrefix,
  getRules,
  getTagallAdminOnly,
  getWelcomeEnabled,
  getWelcomeMessage,
  getModerationConfig,
  getAdminOnlyCommands,
  isQuietNow,
  getQuietHours,
  getRateLimits,
  isIgnored,
};
