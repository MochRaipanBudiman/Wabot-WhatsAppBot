const help = require('./help');
const ping = require('./ping');
const echo = require('./echo');
const waktu = require('./waktu');
const group = require('./group');
const menu = require('./menu');
const tagall = require('./tagall');
const stats = require('./stats');
const admin = require('./admin');
const rules = require('./rules');
const { readCustomCommands } = require('./custom');
const { readGroupCommands } = require('./groupCustom');
const commandScopes = require('../services/commandScopes');

// Semua perintah bawaan dihapus — bot hanya memakai perintah kustom yang
// didefinisikan pengguna dari dashboard (global maupun per grup).
const builtIns = {};

// Perintah kustom dibaca ulang setiap pesan. Perintah grup mengalahkan perintah
// global; builtIns (saat ini kosong) diletakkan terakhir agar tidak bisa ditimpa.
function getCommands(chatId) {
  const grup = String(chatId || '').endsWith('@g.us');
  const hasil = { ...readCustomCommands(chatId), ...readGroupCommands(chatId) };
  for (const [nama, cmd] of Object.entries(builtIns)) {
    if (commandScopes.allowedIn(nama, grup)) hasil[nama] = cmd;
  }
  return hasil;
}

module.exports = { builtIns, getCommands };
