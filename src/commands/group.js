module.exports = {
  name: 'group',
  description: 'Menampilkan info grup (hanya di grup)',

  async execute(msg) {
    if (!msg.from.endsWith('@g.us')) {
      await msg.reply('Perintah ini hanya bisa dipakai di dalam grup.');
      return;
    }

    const chat = await msg.getChat();
    const participants = Array.isArray(chat.participants) ? chat.participants.length : 0;
    await msg.reply(
      `*Info Grup*\n\n` +
      `• Nama: ${chat.name || '-'}\n` +
      `• Jumlah anggota: ${participants}\n` +
      `• ID grup: \`${chat.id._serialized}\``
    );
  },
};
