const effective = require('../services/effective');

module.exports = {
  name: 'rules',
  description: 'Menampilkan aturan grup',

  async execute(msg) {
    const rules = effective.getRules(msg.from);
    await msg.reply(`*Aturan Grup*\n\n${rules}`);
  },
};
