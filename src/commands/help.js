const effective = require('../services/effective');
const autoReply = require('../services/autoReply');
const groupContent = require('../services/groupContent');
const commandScopes = require('../services/commandScopes');
const { readCustomCommands } = require('./custom');
const { readGroupCommands } = require('./groupCustom');

function isGrup(msg) {
  return Boolean(msg && String(msg.from || '').endsWith('@g.us'));
}

// Perintah yang benar-benar bisa dipanggil di chat ini, dengan urutan
// kekalahan yang sama seperti router: perintah grup > kustom global.
// (builtIns saat ini kosong — semua perintah dari dashboard.)
function daftarPerintah(msg) {
  const { builtIns } = require('./index');
  const grup = isGrup(msg);
  const terpakai = new Set(Object.keys(builtIns));

  const kustom = [];
  for (const [nama, cmd] of Object.entries(readGroupCommands(msg.from))) {
    if (terpakai.has(nama)) continue;
    terpakai.add(nama);
    kustom.push({ nama, deskripsi: cmd.description || 'Perintah khusus grup' });
  }
  for (const [nama, cmd] of Object.entries(readCustomCommands(msg.from))) {
    if (terpakai.has(nama)) continue;
    terpakai.add(nama);
    kustom.push({ nama, deskripsi: cmd.description || 'Perintah kustom' });
  }

  const bawaan = Object.entries(builtIns)
    .filter(([nama]) => commandScopes.allowedIn(nama, grup))
    .map(([nama, cmd]) => ({ nama, deskripsi: cmd.description || '' }));

  const urut = (a, b) => a.nama.localeCompare(b.nama, 'id');
  return { bawaan: bawaan.sort(urut), kustom: kustom.sort(urut) };
}

// Auto-reply dibaca ulang dari file setiap kali !help dipanggil, jadi
// tambah/ubah/hapus dari dashboard langsung terlihat. Hanya aturan yang
// targetnya mencakup chat ini yang ditampilkan.
function daftarAutoReply(msg) {
  const grup = isGrup(msg);
  const sumber = grup
    ? [...groupContent.readAuto(msg.from), ...autoReply.readAutoRaw()]
    : autoReply.readAutoRaw();
  const terpakai = new Set();
  const hasil = [];

  for (const item of sumber) {
    if (!item || item.enabled === false) continue;
    const keyword = String(item.keyword || '').trim();
    if (!keyword) continue;
    if (!String(item.reply || '').trim() && !item.image) continue;
    if (!autoReply.targetCocok(msg, item)) continue;

    const kunci = keyword.toLowerCase();
    if (terpakai.has(kunci)) continue;
    terpakai.add(kunci);
    hasil.push({ keyword, gambar: Boolean(item.image) });
  }

  return hasil.sort((a, b) => a.keyword.localeCompare(b.keyword, 'id'));
}

module.exports = {
  name: 'help',
  description: 'Menampilkan daftar perintah yang tersedia di chat ini',

  // Diekspor untuk pengujian unit (daftarPerintah/daftarAutoReply).
  __test: { daftarPerintah, daftarAutoReply },

  async execute(msg) {
    const prefix = effective.getPrefix(msg.from);
    const { bawaan, kustom } = daftarPerintah(msg);
    const auto = daftarAutoReply(msg);

    const bagian = [];
    if (bawaan.length) {
      bagian.push(
        '*Perintah Bawaan*\n' +
        bawaan.map((cmd) => `• *${prefix}${cmd.nama}* - ${cmd.deskripsi}`).join('\n')
      );
    }
    if (kustom.length) {
      bagian.push(
        '*Perintah Kustom*\n' +
        kustom.map((cmd) => `• *${prefix}${cmd.nama}* - ${cmd.deskripsi}`).join('\n')
      );
    }
    if (auto.length) {
      bagian.push(
        '*Balasan Otomatis*\n' +
        auto.map((item) => `• *${item.keyword}*${item.gambar ? ' (gambar)' : ''}`).join('\n')
      );
    }

    await msg.reply(
      `*Daftar Perintah Bot*\n` +
      `Prefix di chat ini: *${prefix}*\n\n` +
      `${bagian.join('\n\n')}\n\n` +
      `Ketik perintah di chat ini untuk mencoba.`
    );
  },
};
