const config = require('../config');
const groupSettings = require('./groupSettings');

// Izin bot sekarang diatur per grup lewat toggle di dashboard.
// ALLOWED_GROUPS di .env hanya dipakai sebagai fallback untuk instalasi lama
// yang belum punya toggle tersimpan.
function isAllowed(chatId) {
  const id = String(chatId || '');
  if (!id.endsWith('@g.us')) return false;

  const toggle = groupSettings.get(id).enabled;
  if (typeof toggle === 'boolean') return toggle;
  if (config.allowedGroups.length) return config.allowedGroups.includes(id);
  return true;
}

// Dipakai broadcast "all" agar target mengikuti toggle izin yang sama
// dengan pesan masuk, bukan hanya ALLOWED_GROUPS lama.
function filterAllowedGroups(chats) {
  return (Array.isArray(chats) ? chats : [])
    .filter((chat) => chat && chat.isGroup && chat.id && isAllowed(chat.id._serialized))
    .map((chat) => chat.id._serialized);
}

module.exports = { isAllowed, filterAllowedGroups };
