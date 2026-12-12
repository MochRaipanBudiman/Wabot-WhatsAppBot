const fs = require('fs');
const path = require('path');
const effective = require('../services/effective');
const commandScopes = require('../services/commandScopes');
const { getSenderName } = require('../services/contact');
const { writeJsonAtomic } = require('../services/jsonFile');

const FILE = path.join(__dirname, '..', '..', 'data', 'custom-commands.json');

function readCustomRaw() {
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Gagal membaca perintah kustom:', err.message);
    return [];
  }
}

function writeCustomRaw(commands) {
  writeJsonAtomic(FILE, commands);
}

function render(reply, msg, args, prefix, senderName) {
  const rawSender = msg.author || msg.from || '';
  const fallbackSender = rawSender.includes('@') ? rawSender.split('@')[0] : rawSender;
  const variables = {
    '{prefix}': prefix || process.env.BOT_PREFIX || '!',
    '{sender}': senderName || fallbackSender,
    '{args}': Array.isArray(args) ? args.join(' ') : '',
    '{time}': new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
  };

  return Object.entries(variables).reduce(
    (text, [key, value]) => text.split(key).join(value),
    String(reply || '')
  );
}

// Mengubah file JSON menjadi objek perintah yang siap dipanggil router.
// Bila chatId diberikan, perintah disaring sesuai pilihan "Tampilkan di".
function readCustomCommands(chatId) {
  const result = {};
  const grup = String(chatId || '').endsWith('@g.us');

  for (const item of readCustomRaw()) {
    if (!item || typeof item.name !== 'string' || item.enabled === false) continue;
    const name = item.name.trim().toLowerCase();
    if (!name || !/^[a-z0-9_-]+$/.test(name)) continue;

    const scope = commandScopes.SCOPES.includes(item.scope) ? item.scope : 'all';
    if (scope !== 'all' && scope !== (grup ? 'group' : 'private')) continue;

    const cooldown = Math.trunc(Number(item.cooldown));
    result[name] = {
      name,
      description: item.description || 'Perintah kustom',
      // Jeda khusus perintah ini (detik); 0 = hanya batas umum.
      cooldown: Number.isFinite(cooldown) && cooldown > 0 ? Math.min(cooldown, 3600) : 0,
      async execute(msg, args) {
        if (!item.reply) {
          await msg.reply('Perintah ini belum memiliki balasan.');
          return;
        }
        const replyText = String(item.reply);
        const senderName = replyText.includes('{sender}') ? await getSenderName(msg) : '';
        await msg.reply(render(replyText, msg, args, effective.getPrefix(msg.from), senderName));
      },
    };
  }

  return result;
}

module.exports = { FILE, readCustomRaw, writeCustomRaw, readCustomCommands, render };
