module.exports = {
  name: 'ping',
  description: 'Mengecek apakah bot masih aktif',

  async execute(msg) {
    await msg.reply('Pong! 🏓 Bot masih aktif.');
  },
};
