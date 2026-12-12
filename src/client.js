const fs = require('fs');
const path = require('path');
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

const config = require('./config');
const stats = require('./services/stats');
const groupAccess = require('./services/groupAccess');
const media = require('./services/media');
const handleMessage = require('./handlers/messageHandler');
const handleGroupJoin = require('./services/welcome');

const notify = (payload) => {
  if (process.send) process.send(payload);
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Hanya proses bot yang menulis statistik ke disk.
setInterval(() => {
  try { stats.flush(); } catch (err) { console.error('Gagal flush statistik:', err.message); }
}, 15000).unref();
process.on('exit', () => {
  try { stats.flush(); } catch (_) {}
});

if (process.env.CHROME_PATH && !fs.existsSync(process.env.CHROME_PATH)) {
  console.warn(`Peringatan: CHROME_PATH="${process.env.CHROME_PATH}" tidak ditemukan. Mencari Chrome/Chromium sistem...`);
}

// Gunakan Chrome yang sudah terpasang di sistem agar tidak perlu mengunduh Chromium.
const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  process.env.LOCALAPPDATA
    ? `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`
    : null,
  process.env.PREFIX ? `${process.env.PREFIX}/bin/chromium` : null,
  process.env.PREFIX ? `${process.env.PREFIX}/bin/chromium-browser` : null,
  '/data/data/com.termux/files/usr/bin/chromium',
  '/data/data/com.termux/files/usr/bin/chromium-browser',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

const chromePath = chromeCandidates.find((candidate) => candidate && fs.existsSync(candidate));

if (!chromePath) {
  throw new Error(
    'Chrome/Chromium tidak ditemukan. Di Termux jalankan: pkg install chromium, lalu isi CHROME_PATH=$PREFIX/bin/chromium di .env'
  );
}

const isTermux = Boolean(process.env.PREFIX && process.env.PREFIX.includes('com.termux'));
const puppeteerArgs = ['--no-sandbox', '--disable-setuid-sandbox'];
if (isTermux) {
  puppeteerArgs.push(
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--no-first-run',
    '--disable-extensions'
  );
}
if (process.env.CHROME_ARGS) {
  puppeteerArgs.push(
    ...process.env.CHROME_ARGS.split(',').map((arg) => arg.trim()).filter(Boolean)
  );
}

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: path.join(__dirname, '..', '.wwebjs_auth') }),
  puppeteer: {
    headless: true,
    executablePath: chromePath,
    args: puppeteerArgs,
  },
});

function syncGroups() {
  client.getChats()
    .then((chats) => {
      const groups = chats
        .filter((chat) => chat.isGroup)
        .map((chat) => ({
          id: chat.id._serialized,
          name: chat.name,
          participants: Array.isArray(chat.participants) ? chat.participants.length : 0,
        }));
      notify({ type: 'groups', groups });
    })
    .catch((err) => console.error('Gagal mengambil daftar grup:', err.message));
}

client.on('qr', (qr) => {
  console.log('\nScan QR ini dengan WhatsApp > Perangkat Tertaut:\n');
  qrcode.generate(qr, { small: true });
  notify({ type: 'qr', qr });
});

client.on('loading_screen', (percent, message) => {
  console.log(`Memuat WhatsApp: ${percent}% - ${message}`);
  notify({ type: 'loading', percent, message });
});

client.on('authenticated', () => {
  console.log('Sesi berhasil disimpan.');
  notify({ type: 'authenticated' });
});

client.on('ready', () => {
  console.log(`Bot siap digunakan! Ketik ${config.prefix}help untuk melihat perintah.`);
  notify({ type: 'ready' });
  syncGroups();
});

client.on('group_join', (notification) => {
  Promise.resolve(handleGroupJoin(notification, client)).catch((err) => {
    console.error('Gagal mengirim pesan sambutan:', err.message);
  });
  syncGroups();
});
client.on('group_leave', () => syncGroups());

client.on('auth_failure', (message) => {
  console.error('Autentikasi gagal:', message);
  notify({ type: 'auth_failure', message });
});

client.on('disconnected', (reason) => {
  console.warn('Bot terputus:', reason);
  notify({ type: 'disconnected', reason });
});

client.on('message', (msg) => {
  Promise.resolve(handleMessage(msg)).catch((err) => {
    console.error('Gagal memproses pesan masuk:', err);
  });
});

// Perintah dari dashboard (server.js), misalnya broadcast terjadwal dan sinkronisasi statistik.
process.on('message', async (message) => {
  if (!message || typeof message !== 'object') return;

  if (message.type === 'stats_replace') {
    stats.replace(message.stats, true);
    console.log('Statistik disinkronkan dari restore dashboard.');
    return;
  }

  if (message.type === 'shutdown') {
    shutdown();
    return;
  }

  if (message.type !== 'broadcast') return;

  try {
    let targets = [];

    if (Array.isArray(message.targets) && message.targets.length) {
      targets = message.targets; // retry hanya ke target yang gagal sebelumnya
    } else if (message.chatId && message.chatId !== 'all') {
      targets = [message.chatId];
    } else {
      const chats = await client.getChats();
      targets = groupAccess.filterAllowedGroups(chats);
    }

    let sentCount = 0;
    const errors = [];
    const failedTargets = [];

    for (let i = 0; i < targets.length; i++) {
      const id = targets[i];
      try {
        const file = message.image ? media.resolve(message.image) : null;
        if (file) {
          await client.sendMessage(id, MessageMedia.fromFilePath(file), { caption: message.message || '' });
        } else {
          await client.sendMessage(id, message.message || '');
        }
        sentCount += 1;
      } catch (err) {
        errors.push(`${id}: ${err.message}`);
        failedTargets.push(id);
      }
      if (i < targets.length - 1) await delay(1200);
    }

    if (sentCount === 0 && targets.length > 0) {
      throw new Error(errors.join('; ') || 'Semua target gagal dikirim.');
    }

    notify({
      type: 'broadcast_sent',
      id: message.id || null,
      count: sentCount,
      total: targets.length,
      errors,
      failedTargets,
    });
  } catch (err) {
    console.error('Gagal mengirim broadcast:', err.message);
    notify({ type: 'broadcast_error', id: message.id || null, error: err.message });
  }
});

let shuttingDown = false;
const shutdown = async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  stats.flush();
  try {
    await client.destroy();
  } catch (_) {
    // Client mungkin belum selesai diinisialisasi.
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

module.exports = client;
