const fs = require('fs');
const path = require('path');
const { writeJsonAtomic } = require('./jsonFile');

const FILE = path.join(__dirname, '..', '..', 'data', 'group-settings.json');

function readAll() {
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Gagal membaca pengaturan grup:', err.message);
    return {};
  }
}

function writeAll(data) {
  writeJsonAtomic(FILE, data);
}

function get(chatId) {
  return readAll()[chatId] || {};
}

function update(chatId, values) {
  const semua = readAll();
  semua[chatId] = { ...(semua[chatId] || {}), ...values };
  writeAll(semua);
  return semua[chatId];
}

function remove(chatId) {
  const semua = readAll();
  delete semua[chatId];
  writeAll(semua);
}

module.exports = { FILE, readAll, writeAll, get, update, remove };
