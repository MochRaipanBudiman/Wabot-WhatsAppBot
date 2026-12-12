const effective = require('../services/effective');

module.exports = {
  name: 'echo',
  description: 'Mengulang teks yang kamu kirim',

  async execute(msg, args) {
    const teks = args.join(' ');
    if (!teks) {
      const prefix = effective.getPrefix(msg.from);
      await msg.reply(`Cara pakai: *${prefix}echo <teks>*`);
      return;
    }
    await msg.reply(teks);
  },
};
