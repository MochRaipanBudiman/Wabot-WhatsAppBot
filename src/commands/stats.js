const { top } = require('../services/stats');

module.exports = {
  name: 'stats',
  description: 'Menampilkan statistik pesan terbanyak',

  async execute(msg) {
    const daftar = top(msg.from, 5);
    if (!daftar.length) {
      await msg.reply('Belum ada statistik pesan di chat ini.');
      return;
    }

    const { nama } = require('../services/contact');
    const names = await Promise.all(daftar.map(([id]) => nama(id)));
    const baris = daftar.map(([, jumlah], i) => `${i + 1}. ${names[i]} — ${jumlah} pesan`);

    const namaChat = msg.from.endsWith('@g.us') ? (await msg.getChat()).name : 'chat pribadi';
    await msg.reply(`*Statistik ${namaChat}*\n\n${baris.join('\n')}`);
  },
};
