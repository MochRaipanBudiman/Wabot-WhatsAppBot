const effective = require('../services/effective');
const groupContent = require('../services/groupContent');
const { getSenderName } = require('../services/contact');
const { render } = require('./custom');

function readGroupCommands(chatId) {
  const hasil = {};
  for (const item of groupContent.readCommands(chatId)) {
    if (!item.enabled || !item.name || !/^[a-z0-9_-]+$/.test(item.name)) continue;
    hasil[item.name] = {
      name: item.name,
      description: item.description || 'Perintah khusus grup',
      async execute(msg, args) {
        const teks = String(item.reply || '');
        const senderName = teks.includes('{sender}') ? await getSenderName(msg) : '';
        await msg.reply(render(teks, msg, args, effective.getPrefix(msg.from), senderName));
      },
    };
  }
  return hasil;
}

module.exports = { readGroupCommands };
