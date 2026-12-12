module.exports = {
  name: 'admin',
  description: 'Menampilkan daftar admin grup',

  async execute(msg) {
    if (!msg.from.endsWith('@g.us')) {
      await msg.reply('Perintah ini hanya bisa dipakai di dalam grup.');
      return;
    }

    const chat = await msg.getChat();
    const admin = (chat.participants || []).filter((p) => p.isAdmin || p.isSuperAdmin);
    if (!admin.length) {
      await msg.reply('Grup ini tidak memiliki admin yang terdeteksi.');
      return;
    }

    const { nama } = require('../services/contact');
    const names = await Promise.all(admin.map((p) => nama(p.id._serialized)));
    const baris = names.map((n) => `• ${n}`);

    await msg.reply(`*Admin ${chat.name}*\n\n${baris.join('\n')}`);
  },
};
