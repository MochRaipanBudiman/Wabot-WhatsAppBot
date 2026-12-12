module.exports = {
  name: 'waktu',
  description: 'Menampilkan waktu dan tanggal saat ini',

  async execute(msg) {
    const sekarang = new Date().toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      dateStyle: 'full',
      timeStyle: 'medium',
    });
    await msg.reply(`Sekarang pukul *${sekarang}* (WIB).`);
  },
};
