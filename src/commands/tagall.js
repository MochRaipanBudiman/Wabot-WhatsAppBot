const effective = require('../services/effective');
const { isAdminOrOwner } = require('../services/contact');

module.exports = {
  name: 'tagall',
  description: 'Mention semua anggota grup',

  async execute(msg, args) {
    if (!msg.from.endsWith('@g.us')) {
      await msg.reply('Perintah ini hanya bisa dipakai di dalam grup.');
      return;
    }

    const chat = await msg.getChat();

    if (effective.getTagallAdminOnly(msg.from)) {
      const boleh = await isAdminOrOwner(msg, chat);
      if (!boleh) {
        const prefix = effective.getPrefix(msg.from);
        await msg.reply(`Maaf, perintah ${prefix}tagall hanya bisa dipakai oleh admin grup.`);
        return;
      }
    }

    const mentions = [...new Set(
      (chat.participants || [])
        .map((p) => p?.id?._serialized)
        .filter(Boolean)
    )];
    const teks = args.join(' ') || '📢 Pemberitahuan untuk semua anggota grup';
    const client = require('../client');

    await client.sendMessage(msg.from, teks, { mentions });
  },
};
