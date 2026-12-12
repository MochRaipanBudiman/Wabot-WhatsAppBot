const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = path.join(__dirname, '..', '..', 'data', 'media');
const MAX_BYTES = 4 * 1024 * 1024;
const MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};
const NAME_PATTERN = /^[a-z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/i;

// Nama file disimpan di JSON; hanya nama polos yang diterima agar tidak bisa
// dipakai untuk membaca file di luar data/media.
function normalizeName(value) {
  const name = path.basename(String(value || '').trim());
  return NAME_PATTERN.test(name) ? name : '';
}

// Menyimpan gambar dari data URL (hasil unggahan dashboard) ke data/media.
function saveDataUrl(dataUrl, prefix = 'img') {
  const raw = String(dataUrl || '');
  const match = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i.exec(raw);
  if (!match) return { error: 'Format gambar tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.' };

  const ext = MIME_EXT[match[1].toLowerCase()];
  if (!ext) return { error: 'Format gambar tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.' };

  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (!buffer.length) return { error: 'File gambar kosong.' };
  if (buffer.length > MAX_BYTES) return { error: 'Ukuran gambar maksimal 4 MB.' };

  const aman = String(prefix || 'img').replace(/[^a-z0-9_-]/gi, '') || 'img';
  const file = `${aman}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(path.join(DIR, file), buffer);
  } catch (err) {
    console.error('Gagal menyimpan gambar:', err.message);
    return { error: 'Gagal menyimpan gambar. Periksa ruang penyimpanan.' };
  }
  return { file };
}

function resolve(file) {
  const name = normalizeName(file);
  if (!name) return null;
  const full = path.join(DIR, name);
  try {
    return fs.statSync(full).isFile() ? full : null;
  } catch (_) {
    return null;
  }
}

function remove(file) {
  const full = resolve(file);
  if (!full) return;
  try {
    fs.unlinkSync(full);
  } catch (_) {
    // File sudah hilang atau tidak bisa dihapus; tidak perlu menggagalkan aksi.
  }
}

module.exports = { DIR, MAX_BYTES, normalizeName, saveDataUrl, resolve, remove };
