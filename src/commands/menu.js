const effective = require('../services/effective');
const { readCustomCommands } = require('./custom');

module.exports = {
  name: 'menu',
  description: 'Menampilkan menu utama perintah bot',

  async execute(msg) {
    const prefix = effective.getPrefix(msg.from);
    const custom = Object.values(readCustomCommands(msg.from));
    const customSection = custom.length
      ? '\n\n*Perintah Kustom*\n' + custom.map((c) => `• *${prefix}${c.name}* — ${c.description}`).join('\n')
      : '';

    await msg.reply(
      `*Menu Bot WhatsApp*\n\n` +
      `*Perintah Umum*\n` +
      `• *${prefix}help* — Daftar semua perintah\n` +
      `• *${prefix}ping* — Cek status bot\n` +
      `• *${prefix}waktu* — Tanggal & jam WIB\n` +
      `• *${prefix}echo <teks>* — Mengulang teks\n\n` +
      `*Perintah Grup*\n` +
      `• *${prefix}group* — Info & ID grup\n` +
      `• *${prefix}admin* — Daftar admin grup\n` +
      `• *${prefix}rules* — Aturan grup\n` +
      `• *${prefix}stats* — Statistik pesan terbanyak\n` +
      `• *${prefix}tagall [pesan]* — Mention semua anggota` +
      customSection
    );
  },
};
