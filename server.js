const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ quiet: true, path: path.join(__dirname, '.env') });
const { spawn, spawnSync } = require('child_process');
const express = require('express');
const QRCode = require('qrcode');

const {
  readCustomRaw,
  writeCustomRaw,
} = require('./src/commands/custom');
const { builtIns } = require('./src/commands');
const commandScopes = require('./src/services/commandScopes');
const autoReply = require('./src/services/autoReply');
const settingsService = require('./src/services/settings');
const groupSettings = require('./src/services/groupSettings');
const groupContent = require('./src/services/groupContent');
const groupAccess = require('./src/services/groupAccess');
const broadcasts = require('./src/services/broadcasts');
const stats = require('./src/services/stats');
const media = require('./src/services/media');
const aiReply = require('./src/services/aiReply');
const moderationLog = require('./src/services/moderationLog');
const quietHours = require('./src/services/quietHours');

const app = express();
const ENV_FILE = path.join(__dirname, '.env');
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.UI_PORT || 3000);
const LOG_LIMIT = 300;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const LOGIN_FAIL_LIMIT = 5;
const LOGIN_LOCK_MS = 30 * 1000;
const LOGIN_MAX_LOCK_MS = 8 * LOGIN_LOCK_MS;
const ACTION_COOLDOWN_MS = 1500;
// Jeda auto-reconnect bertingkat; jumlah entri = batas percobaan.
const RECONNECT_DELAYS_MS = [5000, 15000, 30000, 60000, 120000];
// Cukup lama untuk mengirim ke ratusan grup (1,2 detik per chat) tanpa duplikat.
const BROADCAST_PENDING_TTL_MS = 10 * 60 * 1000;
const AUTH_CLEANUP_MS = 10 * 60 * 1000;

const ENV_KEYS = [
  'BOT_PREFIX',
  'OWNER_NUMBER',
  'CHROME_PATH',
  'CHROME_ARGS',
  'GROUP_ONLY',
  'ALLOWED_GROUPS',
  'UI_PORT',
  'UI_PIN',
  'AUTO_START_BOT',
  'AUTO_RECONNECT',
];

let child = null;
let childGeneration = 0;
let stoppingPromise = null;
let reconnectTimer = null;
let reconnectAttempt = 0;
// true saat proses bot dihentikan sengaja, agar penutupan proses tidak memicu reconnect.
let suppressReconnect = false;
let botState = 'stopped'; // stopped | starting | waiting_scan | ready | disconnected | error
let currentQR = null;
let currentQRDataUrl = null;
let qrGeneration = 0;
let logs = [];
let knownGroups = [];
const pendingBroadcasts = new Map(); // id -> timestamp
const sessions = new Map(); // token -> expiresAt
const loginFailures = new Map(); // ip -> { count, lockedUntil, updatedAt }
const lastActionAt = new Map(); // aksi dashboard -> timestamp terakhir
let pendingStatsSync = null; // stats yang menunggu dikirim ke proses bot
let quietDeferLogged = false; // agar penundaan broadcast saat jam tenang dicatat sekali

function addLog(text, source = 'ui') {
  logs.push({ time: new Date().toISOString(), source, text: String(text).replace(/\r?\n$/, '') });
  if (logs.length > LOG_LIMIT) logs.shift();
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const handle = (fn) => (req, res) =>
  Promise.resolve(fn(req, res)).catch((err) => {
    console.error(err);
    res.status(500).json({ ok: false, error: err.message });
  });

function stripWrappingQuotes(value) {
  if (value.length >= 2) {
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      return value.slice(1, -1);
    }
  }
  return value;
}

function sanitizeEnvValue(key, rawValue) {
  const cleaned = String(rawValue ?? '').replace(/\0/g, '');
  if (key === 'ALLOWED_GROUPS') {
    return cleaned
      .split(/[\r\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .join(',');
  }
  if (key === 'OWNER_NUMBER') {
    return cleaned.replace(/\D/g, '');
  }
  if (key === 'UI_PIN') {
    return cleaned.replace(/[\r\n]+/g, '').trim();
  }
  return cleaned.replace(/[\r\n]+/g, ' ').trim();
}

function readEnvFile() {
  const result = {};
  if (!fs.existsSync(ENV_FILE)) return result;

  for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const val = stripWrappingQuotes(trimmed.slice(index + 1).trim());
    result[key] = val;
  }
  return result;
}

function writeEnvFile(values) {
  const raw = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : '';
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw ? raw.split(/\r?\n/) : [];
  const seen = new Set();
  const output = [];

  // Perbarui key yang dikelola dashboard di tempat, sambil mempertahankan
  // komentar, urutan, dan variabel kustom milik pengguna.
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      output.push(line);
      continue;
    }
    const index = trimmed.indexOf('=');
    if (index === -1) {
      output.push(line);
      continue;
    }
    const key = trimmed.slice(0, index).trim();
    if (!ENV_KEYS.includes(key)) {
      output.push(line);
      continue;
    }
    output.push(`${key}=${sanitizeEnvValue(key, values[key])}`);
    seen.add(key);
  }

  // Tambahkan key yang belum ada di file dengan urutan standar.
  for (const key of ENV_KEYS) {
    if (!seen.has(key)) output.push(`${key}=${sanitizeEnvValue(key, values[key])}`);
  }
  while (output.length && output[output.length - 1] === '') output.pop();

  const content = output.join(eol) + eol;
  const tmp = `${ENV_FILE}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, content, 'utf8');
    fs.renameSync(tmp, ENV_FILE);
  } catch (err) {
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      fs.writeFileSync(ENV_FILE, content, 'utf8');
    } catch (fallbackErr) {
      console.error('Gagal menulis .env:', fallbackErr.message);
      throw fallbackErr;
    }
  }
}

function isLocalRequest(req) {
  const addr = req.socket?.remoteAddress || '';
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function getUiPin() {
  // .env adalah sumber kebenaran agar perubahan PIN dari dashboard langsung aktif.
  const env = readEnvFile();
  if (Object.hasOwn(env, 'UI_PIN')) return String(env.UI_PIN || '').trim();
  return String(process.env.UI_PIN || '').trim();
}

function isValidChromePath(value) {
  const cleaned = String(value || '').trim();
  if (!cleaned) return true;
  try {
    if (!fs.existsSync(cleaned) || !fs.statSync(cleaned).isFile()) return false;
  } catch (_) {
    return false;
  }
  const base = path.basename(cleaned).toLowerCase();
  return /^(chrome|chromium|chromium-browser|google-chrome)(\.exe)?$/.test(base);
}

function isValidGroupId(value) {
  const id = String(value || '').trim();
  if (!id || id.length > 120) return false;
  // Samakan dengan validasi penyimpanan konten grup: grup WhatsApp memakai @g.us.
  return groupContent.validGroupId(id);
}

function actionCooldown(key) {
  const now = Date.now();
  const wait = ACTION_COOLDOWN_MS - (now - (lastActionAt.get(key) || 0));
  if (wait > 0) return Math.ceil(wait / 1000);
  lastActionAt.set(key, now);
  return 0;
}

function requestHasOwnPin(req) {
  return typeof req.headers['x-ui-pin'] === 'string' && req.headers['x-ui-pin'].length > 0;
}

function isSameOriginRequest(req) {
  const origin = req.headers.origin;
  // Klien non-browser (shortcut/curl) memakai X-UI-PIN, bukan cookie.
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch (_) {
    return false;
  }
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const pair of String(cookieHeader).split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch (_) {
      out[key] = val; // cookie malformed jangan sampai melempar URIError
    }
  }
  return out;
}

function pinMatches(provided, expected) {
  if (!expected || typeof provided !== 'string') return false;
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function isPinLocked(ip) {
  const failure = loginFailures.get(ip);
  if (!failure) return false;
  if (failure.lockedUntil > Date.now()) return true;
  if (failure.lockedUntil && failure.lockedUntil <= Date.now()) {
    loginFailures.set(ip, { ...failure, count: 0, lockedUntil: 0, updatedAt: Date.now() });
    return false;
  }
  return false;
}

function recordPinFailure(ip) {
  const now = Date.now();
  const failure = loginFailures.get(ip);
  if (failure && failure.lockedUntil && failure.lockedUntil <= now) {
    loginFailures.set(ip, { ...failure, count: 0, lockedUntil: 0, updatedAt: now });
  }
  const current = loginFailures.get(ip);
  const streak = current ? current.count + 1 : 1;
  if (streak < LOGIN_FAIL_LIMIT) {
    // Pertahankan round agar eskalasi kunci berikutnya tetap berlaku.
    loginFailures.set(ip, { ...(current || {}), count: streak, lockedUntil: 0, updatedAt: now });
    return 0;
  }
  // Es kaleng bertingkat: 30s, 60s, 120s, 240s untuk kunci berikutnya.
  const round = current && current.round ? current.round : 1;
  const multiplier = Math.min(2 ** (round - 1), 8);
  const lockedUntil = now + Math.min(LOGIN_LOCK_MS * multiplier, LOGIN_MAX_LOCK_MS);
  loginFailures.set(ip, { count: 0, round: round + 1, lockedUntil, updatedAt: now });
  return lockedUntil;
}

setInterval(() => {
  const now = Date.now();
  for (const [token, expiresAt] of sessions) {
    if (expiresAt <= now) sessions.delete(token);
  }
  for (const [ip, failure] of loginFailures) {
    if (failure.updatedAt && now - failure.updatedAt > LOGIN_LOCK_MS * 10) loginFailures.delete(ip);
  }
}, AUTH_CLEANUP_MS).unref();

function isAuthenticated(req, pin) {
  const ip = req.socket?.remoteAddress || 'unknown';
  const headerPin = req.headers['x-ui-pin'];
  if (typeof headerPin === 'string' && headerPin.length) {
    if (isPinLocked(ip)) return false;
    if (pinMatches(headerPin, pin)) {
      loginFailures.delete(ip);
      return true;
    }
    // Header PIN salah ikut dihitung agar brute-force tetap kena kunci.
    recordPinFailure(ip);
    return false;
  }

  const cookies = parseCookies(req.headers.cookie);
  const token = cookies.botwa_session;
  if (!token) return false;

  const expiresAt = sessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function autoReconnectEnabled() {
  // .env adalah sumber kebenaran, sama seperti PIN dashboard.
  const env = readEnvFile();
  if (Object.hasOwn(env, 'AUTO_RECONNECT')) {
    return String(env.AUTO_RECONNECT).trim().toLowerCase() !== 'false';
  }
  return String(process.env.AUTO_RECONNECT ?? 'true').trim().toLowerCase() !== 'false';
}

function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function cancelReconnect(reason) {
  clearReconnectTimer();
  reconnectAttempt = 0;
  if (reason) addLog(`Auto-reconnect dibatalkan: ${reason}.`);
}

// Dijadwalkan saat koneksi WhatsApp putus / proses bot mati tanpa sengaja.
function scheduleReconnect(reason) {
  if (suppressReconnect || stoppingPromise) return;
  if (reconnectTimer) return;
  if (!autoReconnectEnabled()) {
    addLog(`Auto-reconnect nonaktif (AUTO_RECONNECT=false). ${reason}.`, 'error');
    return;
  }
  if (reconnectAttempt >= RECONNECT_DELAYS_MS.length) {
    botState = 'error';
    addLog(`Auto-reconnect menyerah setelah ${RECONNECT_DELAYS_MS.length} percobaan. Klik Start untuk mencoba lagi.`, 'error');
    return;
  }

  const delay = RECONNECT_DELAYS_MS[reconnectAttempt];
  reconnectAttempt += 1;
  botState = 'reconnecting';
  addLog(
    `${reason}. Menyambung ulang dalam ${Math.round(delay / 1000)} detik (percobaan ${reconnectAttempt}/${RECONNECT_DELAYS_MS.length}).`,
    'error'
  );

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    if (stoppingPromise) return;
    // Proses lama mungkin masih hidup (client WhatsApp mati) -> hentikan dulu.
    if (child) {
      const hasil = await stopBot('auto');
      if (hasil && hasil.stopped === false) {
        suppressReconnect = false;
        scheduleReconnect('proses bot lama tidak bisa dihentikan');
        return;
      }
    }
    suppressReconnect = false;
    addLog('Menjalankan ulang bot (auto-reconnect)...');
    const started = startBot();
    if (!started.started) {
      suppressReconnect = false;
      scheduleReconnect('gagal menjalankan ulang bot');
    }
  }, delay);
}

function startBot() {
  if (child) return { started: false, message: 'Bot sudah berjalan.' };
  if (stoppingPromise) return { started: false, message: 'Bot sedang dalam proses berhenti, coba sebentar lagi.' };

  clearReconnectTimer();
  suppressReconnect = false;
  botState = 'starting';
  currentQR = null;
  currentQRDataUrl = null;
  qrGeneration += 1;
  const generation = ++childGeneration;
  knownGroups = [];
  pendingBroadcasts.clear();
  addLog('Menjalankan bot...');

  const fileEnv = readEnvFile();
  // .env adalah sumber kebenaran PIN dashboard; nilai OS tidak lagi menimpa UI.
  child = spawn(process.execPath, ['src/index.js'], {
    cwd: __dirname,
    env: { ...process.env, ...fileEnv },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  const target = child;

  const consume = (data, source) => {
    String(data)
      .split(/\r?\n/)
      .filter(Boolean)
      .forEach((line) => addLog(line, source));
  };

  target.stdout.on('data', (data) => consume(data, 'bot'));
  target.stderr.on('data', (data) => consume(data, 'error'));

  target.on('message', (message) => {
    if (generation !== childGeneration) return; // abaikan IPC dari child lama
    if (!message || typeof message !== 'object') return;

    try {
      switch (message.type) {
      case 'qr': {
        currentQR = message.qr;
        botState = 'waiting_scan';
        const generation = ++qrGeneration;
        QRCode.toDataURL(message.qr)
          .then((url) => {
            if (generation !== qrGeneration || !currentQR) return;
            currentQRDataUrl = url;
          })
          .catch((err) => addLog(`Gagal membuat gambar QR: ${err.message}`, 'error'));
        break;
      }
      case 'ready':
        qrGeneration += 1;
        currentQR = null;
        currentQRDataUrl = null;
        if (reconnectAttempt > 0) addLog('Bot tersambung kembali setelah auto-reconnect.');
        reconnectAttempt = 0;
        suppressReconnect = false;
        botState = 'ready';
        if (pendingStatsSync) {
          try {
            target.send({ type: 'stats_replace', stats: pendingStatsSync });
            pendingStatsSync = null;
          } catch (_) {}
        }
        break;
      case 'auth_failure':
        botState = 'error';
        scheduleReconnect('Autentikasi WhatsApp gagal (perlu scan QR baru)');
        break;
      case 'disconnected':
        qrGeneration += 1;
        currentQR = null;
        currentQRDataUrl = null;
        botState = 'disconnected';
        scheduleReconnect('Koneksi WhatsApp terputus');
        break;
      case 'groups':
        knownGroups = Array.isArray(message.groups) ? message.groups : [];
        break;
      case 'group_seen':
        if (!knownGroups.some((g) => g.id === message.id)) {
          knownGroups.push({ id: message.id, name: message.id.split('@')[0], participants: 0 });
        }
        break;
      case 'broadcast_sent': {
        if (message.id) {
          pendingBroadcasts.delete(message.id);
          const failedTargets = Array.isArray(message.failedTargets) ? message.failedTargets : [];
          if (failedTargets.length) {
            // Sukses sebagian: jangan tandai selesai, simpan target gagal untuk di-retry.
            broadcasts.markPartial(message.id, failedTargets);
          } else if (message.count > 0) {
            broadcasts.markRan(message.id);
          } else {
            broadcasts.markFailed(message.id);
          }
        }
        addLog(`Broadcast terkirim ke ${message.count}${message.total ? `/${message.total}` : ''} chat.`);
        if (Array.isArray(message.errors) && message.errors.length) {
          addLog(`Sebagian target gagal: ${message.errors.join('; ')}`, 'error');
        }
        break;
      }
      case 'broadcast_error':
        if (message.id) {
          pendingBroadcasts.delete(message.id);
          broadcasts.markFailed(message.id);
        }
        addLog(`Broadcast gagal: ${message.error}`, 'error');
        break;
      default:
        break;
      }
    } catch (err) {
      addLog(`Gagal memproses pesan bot: ${err.message}`, 'error');
    }
  });

  target.on('error', (err) => {
    if (generation !== childGeneration) return;
    addLog(`Gagal menjalankan bot: ${err.message}`, 'error');
    botState = 'error';
    if (child === target) child = null;
    currentQR = null;
    currentQRDataUrl = null;
    scheduleReconnect('Gagal menjalankan proses bot');
  });

  target.on('exit', (code, signal) => {
    if (generation !== childGeneration || child !== target) return;
    addLog(`Bot berhenti (code=${code}, signal=${signal}).`);
    child = null;
    botState = 'stopped';
    currentQR = null;
    currentQRDataUrl = null;
    knownGroups = [];
    pendingBroadcasts.clear();
    scheduleReconnect('Proses bot berhenti tak terduga');
  });

  return { started: true, pid: target.pid };
}

// Hentikan proses bot beserta Chromium turunannya. Di Windows `child.kill()` mematikan
// Node seketika tanpa menjalankan shutdown() di src/client.js, sehingga Chromium tetap
// hidup, memegang folder sesi, dan bentrok dengan bot baru -> WhatsApp me-logout sesi
// (QR muncul terus). `taskkill /T` memastikan Chromium ikut dimatikan.
function killProcessTree(target) {
  if (!target || !target.pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(target.pid), '/T', '/F'], { stdio: 'ignore' });
  }
  try {
    target.kill('SIGKILL');
  } catch (_) {}
}

function stopBot(reason = 'dashboard') {
  if (stoppingPromise) return stoppingPromise;
  if (reason !== 'auto') {
    // Berhenti manual membatalkan jadwal reconnect & mengulang hitungan percobaan.
    cancelReconnect();
  }
  suppressReconnect = true;
  if (!child) {
    botState = 'stopped';
    return Promise.resolve({ stopped: false, message: 'Bot tidak sedang berjalan.' });
  }

  const target = child;
  let promise;
  promise = new Promise((resolve) => {
    let settled = false;
    let exited = false;
    let forcedKill = false;
    let forceTimer = null;
    let hardTimer = null;

    const clearState = () => {
      if (child === target) child = null;
      botState = 'stopped';
      currentQR = null;
      currentQRDataUrl = null;
      knownGroups = [];
      pendingBroadcasts.clear();
    };

    // stoppingPromise dibersihkan lewat .finally() di bawah, karena proses bisa
    // keluar secara sinkron (sebelum stoppingPromise sempat diisi).
    const cleanup = () => {
      clearTimeout(forceTimer);
      clearTimeout(hardTimer);
    };

    const finish = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    target.once('exit', () => {
      exited = true;
      clearState();
      finish({ stopped: true });
      addLog(
        forcedKill
          ? 'Bot dipaksa berhenti (SIGKILL).'
          : (reason === 'auto' ? 'Bot dihentikan untuk auto-reconnect.' : 'Bot dihentikan dari dashboard.')
      );
    });

    // Minta bot menutup Chromium dengan rapi lewat IPC (shutdown() di src/client.js).
    // Kanal IPC bisa sudah tertutup; dalam kasus itu pakai SIGTERM / taskkill.
    let dimintaRapi = false;
    if (typeof target.send === 'function' && target.connected) {
      try {
        target.send({ type: 'shutdown' });
        dimintaRapi = true;
      } catch (_) {
        dimintaRapi = false;
      }
    }
    if (!dimintaRapi) {
      if (process.platform === 'win32') {
        killProcessTree(target);
      } else {
        try {
          target.kill('SIGTERM');
        } catch (_) {}
      }
    }

    forceTimer = setTimeout(() => {
      if (exited || settled) return;
      addLog('Bot lambat berhenti, menghentikan paksa...', 'error');
      forcedKill = true;
      killProcessTree(target);
      hardTimer = setTimeout(() => {
        if (exited) return;
        addLog('Proses bot tidak keluar setelah SIGKILL. Start diblokir untuk mencegah duplikasi.', 'error');
        // child sengaja tidak di-null agar tombol Start tidak memunculkan proses kedua.
        finish({
          stopped: false,
          error: 'Proses bot tidak keluar setelah SIGKILL. Hentikan manual lalu coba lagi.',
        });
      }, 5000);
    }, 5000);
  });
  stoppingPromise = promise;
  promise.finally(() => {
    if (stoppingPromise === promise) stoppingPromise = null;
  });
  return promise;
}

async function restartBot() {
  await stopBot();
  await delay(300);
  return startBot();
}

// Scheduler broadcast: dijalankan dashboard, perintah dikirim ke bot lewat IPC.
function jalankanBroadcast() {
  if (!child || !child.connected || botState !== 'ready') return;

  const nowMs = Date.now();
  for (const [id, triggeredAt] of pendingBroadcasts.entries()) {
    if (nowMs - triggeredAt > BROADCAST_PENDING_TTL_MS) pendingBroadcasts.delete(id);
  }

  const activePending = new Set(pendingBroadcasts.keys());
  const due = broadcasts.findDue(activePending);

  // Jam tenang juga menunda broadcast; scheduler akan mengirimnya setelah
  // jendela berakhir tanpa perlu mengubah jadwal yang tersimpan.
  const jamTenang = quietHours.config(settingsService.readSettings());
  if (quietHours.isActive(jamTenang)) {
    if (due.length && !quietDeferLogged) {
      addLog(`Jam tenang aktif — ${due.length} broadcast ditunda sampai ${jamTenang.end} WIB.`);
      quietDeferLogged = true;
    }
    return;
  }
  quietDeferLogged = false;

  for (const item of due) {
    try {
      pendingBroadcasts.set(item.id, nowMs);
      const targets = Array.isArray(item.failedTargets) && item.failedTargets.length
        ? item.failedTargets
        : undefined;
      child.send({
        type: 'broadcast',
        id: item.id,
        chatId: item.chatId,
        message: item.message,
        image: item.image,
        targets,
      });
      addLog(`Broadcast "${item.name}" dipicu${targets ? ' (retry target gagal)' : ''}.`);
    } catch (err) {
      pendingBroadcasts.delete(item.id);
      try { broadcasts.markFailed(item.id); } catch (writeErr) {
        addLog(`Gagal menyimpan status broadcast: ${writeErr.message}`, 'error');
      }
      addLog(`Gagal memicu broadcast "${item.name}": ${err.message}`, 'error');
    }
  }
}

setInterval(() => {
  try { jalankanBroadcast(); } catch (err) {
    addLog(`Gagal menjalankan scheduler broadcast: ${err.message}`, 'error');
  }
}, 30000).unref();

function commandList() {
  const builtin = Object.entries(builtIns).map(([name, cmd]) => ({
    name,
    description: cmd.description,
    reply: '',
    enabled: true,
    builtin: true,
    scope: commandScopes.getScope(name),
  }));

  const custom = readCustomRaw().map((item) => ({
    name: item.name || '',
    description: item.description || '',
    reply: item.reply || '',
    enabled: item.enabled !== false,
    builtin: false,
    scope: commandScopes.SCOPES.includes(item.scope) ? item.scope : 'all',
    cooldown: Math.max(0, Math.trunc(Number(item.cooldown)) || 0),
  }));

  return [...builtin, ...custom];
}

function validateCommand(payload) {
  const name = String(payload?.name || '').trim().toLowerCase();
  if (!/^[a-z0-9_-]+$/.test(name)) return { error: 'Nama perintah hanya boleh huruf, angka, -, dan _.' };
  if (builtIns[name]) return { error: `Nama "${name}" sudah dipakai perintah bawaan.` };
  if (!String(payload?.reply || '').trim()) return { error: 'Balasan wajib diisi.' };
  return {
    value: {
      name,
      description: String(payload.description || 'Perintah kustom').trim(),
      reply: String(payload.reply).trim(),
      enabled: payload.enabled !== false && payload.enabled !== 'false',
      scope: commandScopes.SCOPES.includes(payload?.scope) ? payload.scope : 'all',
      cooldown: Math.min(Math.max(Math.trunc(Number(payload?.cooldown)) || 0, 0), 3600),
    },
  };
}

function normalizeAutoTargets(raw) {
  const list = Array.isArray(raw)
    ? raw
    : String(raw || '').split(/[\r\n,]+/);
  return [...new Set(list.map((t) => String(t || '').trim()).filter(Boolean))];
}

function isValidAutoTarget(target) {
  return target === 'private' || broadcasts.isValidChatId(target);
}

// Menentukan gambar yang dipakai setelah simpan: unggahan baru (imageData),
// hapus gambar (removeImage), atau gambar yang sudah ada (image).
function resolveImagePayload(payload, prefix, currentFile = '') {
  const lama = media.normalizeName(currentFile);
  if (!payload || typeof payload !== 'object') return { file: lama };

  if (payload.imageData) {
    const saved = media.saveDataUrl(payload.imageData, prefix);
    if (saved.error) return { error: saved.error };
    return { file: saved.file, isNew: true, replaced: lama };
  }
  if (payload.removeImage === true || payload.removeImage === 'true') {
    return { file: '', replaced: lama };
  }
  if ('image' in payload) {
    if (!payload.image) return { file: '', replaced: lama };
    const name = media.normalizeName(payload.image);
    if (!name) return { error: 'Nama file gambar tidak valid.' };
    return { file: name, replaced: lama && lama !== name ? lama : '' };
  }
  return { file: lama };
}

function validateAuto(payload) {
  const keyword = String(payload?.keyword || '').trim().toLowerCase();
  const reply = String(payload?.reply || '').trim();
  // Balasan boleh berupa gambar saja.
  const image = media.normalizeName(payload?.image);
  if (!keyword) return { error: 'Kata kunci wajib diisi.' };
  if (!reply && !image) return { error: 'Balasan teks atau gambar wajib diisi.' };
  const match = ['contains', 'exact', 'starts'].includes(payload.match) ? payload.match : 'contains';
  const scope = ['all', 'private', 'groups', 'selected'].includes(payload.scope) ? payload.scope : 'all';
  const targets = scope === 'selected' ? normalizeAutoTargets(payload.targets) : [];
  if (scope === 'selected' && !targets.length) {
    return { error: 'Pilih minimal 1 target (Chat Pribadi atau grup) untuk auto-reply ini.' };
  }
  if (targets.some((target) => !isValidAutoTarget(target))) {
    return { error: 'Target auto-reply tidak valid. Gunakan "private" atau ID WhatsApp seperti 120363...@g.us.' };
  }
  return {
    value: {
      keyword,
      reply,
      ...(image ? { image } : {}),
      match,
      scope,
      targets,
      enabled: payload.enabled !== false && payload.enabled !== 'false',
    },
  };
}

function autoRuleSignature(item) {
  const scope = item.scope || 'all';
  const targets = scope === 'selected' ? [...normalizeAutoTargets(item.targets)].sort().join(',') : '';
  return `${String(item.keyword || '').trim().toLowerCase()}|${item.match || 'contains'}|${scope}|${targets}`;
}

// ---------- Middleware ----------
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true, limit: '8mb' }));

// ---------- Auth ----------
app.get('/api/auth/status', (req, res) => {
  const pin = getUiPin();
  const local = isLocalRequest(req);
  res.json({
    authRequired: Boolean(pin),
    authenticated: pin ? isAuthenticated(req, pin) : local,
    remoteBlocked: !pin && !local,
  });
});

app.post('/api/auth/login', (req, res) => {
  const pin = getUiPin();
  const ip = req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const failure = loginFailures.get(ip);

  if (isPinLocked(ip)) {
    const waitSec = Math.ceil((failure.lockedUntil - now) / 1000);
    return res.status(429).json({ ok: false, error: `Terlalu banyak percobaan. Coba lagi dalam ${waitSec} detik.` });
  }

  if (!pin) {
    if (!isLocalRequest(req)) {
      return res.status(403).json({ ok: false, error: 'Akses jarak jauh diblokir karena UI_PIN belum diatur.' });
    }
    return res.json({ ok: true });
  }

  const submitted = String(req.body?.pin || '');
  if (!pinMatches(submitted, pin)) {
    const lockedUntil = recordPinFailure(ip);
    if (lockedUntil) {
      return res.status(429).json({ ok: false, error: `Terlalu banyak percobaan. Coba lagi dalam ${Math.ceil(LOGIN_LOCK_MS / 1000)} detik.` });
    }
    return res.status(401).json({ ok: false, error: 'PIN salah.' });
  }

  loginFailures.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, now + SESSION_TTL_MS);
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `botwa_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1000}${secure}`
  );
  res.json({ ok: true });
});

app.post('/api/auth/logout', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.botwa_session) sessions.delete(cookies.botwa_session);
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `botwa_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
  res.json({ ok: true });
});

// Proteksi seluruh API lain
app.use('/api', (req, res, next) => {
  const pin = getUiPin();
  if (!pin) {
    if (!isLocalRequest(req)) {
      return res.status(403).json({
        ok: false,
        error: 'Akses jarak jauh diblokir demi keamanan. Atur UI_PIN lewat perangkat lokal terlebih dahulu.',
      });
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !isSameOriginRequest(req)) {
      return res.status(403).json({ ok: false, error: 'Permintaan ditolak: origin tidak sesuai.' });
    }
    return next();
  }

  if (isPinLocked(req.socket?.remoteAddress || 'unknown')) {
    return res.status(429).json({ ok: false, error: 'Terlalu banyak percobaan PIN. Coba lagi nanti.' });
  }
  if (!isAuthenticated(req, pin)) {
    return res.status(401).json({ ok: false, error: 'Autentikasi diperlukan. Masukkan PIN dashboard.' });
  }
  if (
    !requestHasOwnPin(req) &&
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    !isSameOriginRequest(req)
  ) {
    return res.status(403).json({ ok: false, error: 'Permintaan ditolak: origin tidak sesuai.' });
  }
  return next();
});

// ---------- API ----------
app.get('/api/status', (req, res) => {
  const statSummary = stats.summaryCached();
  const activeBroadcasts = broadcasts.readAll().filter((b) => b.enabled !== false).length;
  res.json({
    state: botState,
    running: Boolean(child),
    pid: child ? child.pid : null,
    qr: currentQRDataUrl,
    groups: knownGroups,
    logs: logs.slice(-150),
    summary: {
      today: statSummary.today,
      total: statSummary.total,
      activeBroadcasts,
      groupCount: knownGroups.length,
    },
  });
});

app.post('/api/bot/start', handle(async (req, res) => {
  if (stoppingPromise) await stoppingPromise;
  cancelReconnect();
  res.json(startBot());
}));
app.post('/api/bot/stop', handle(async (req, res) => res.json(await stopBot())));
app.post('/api/bot/restart', handle(async (req, res) => {
  const wait = actionCooldown('bot-restart');
  if (wait) return res.status(429).json({ ok: false, error: `Tunggu ${wait} detik sebelum restart lagi.` });
  res.json(await restartBot());
}));

app.get('/api/config', handle((req, res) => {
  const env = readEnvFile();
  res.json({
    BOT_PREFIX: env.BOT_PREFIX || '!',
    OWNER_NUMBER: env.OWNER_NUMBER || '',
    CHROME_PATH: env.CHROME_PATH || '',
    CHROME_ARGS: env.CHROME_ARGS || '',
    AUTO_START_BOT: env.AUTO_START_BOT === 'true',
    AUTO_RECONNECT: env.AUTO_RECONNECT === undefined ? true : String(env.AUTO_RECONNECT).toLowerCase() !== 'false',
    GROUP_ONLY: env.GROUP_ONLY === 'true',
    UI_PORT: env.UI_PORT || String(PORT),
    HAS_UI_PIN: Boolean(getUiPin()),
  });
}));

app.post('/api/config', handle((req, res) => {
  const prefix = sanitizeEnvValue('BOT_PREFIX', req.body.BOT_PREFIX);
  if (!prefix || prefix.length > 5 || /\s/.test(prefix)) {
    return res.status(400).json({ ok: false, error: 'Prefix wajib diisi (1–5 karakter tanpa spasi).' });
  }

  const chromePath = sanitizeEnvValue('CHROME_PATH', req.body.CHROME_PATH);
  if (!isValidChromePath(chromePath)) {
    return res.status(400).json({
      ok: false,
      error: 'CHROME_PATH harus file Chrome/Chromium (chrome, chromium, chromium-browser, atau google-chrome).',
    });
  }

  const sebelumnya = readEnvFile();
  const chromeArgsRaw = 'CHROME_ARGS' in req.body
    ? sanitizeEnvValue('CHROME_ARGS', req.body.CHROME_ARGS)
    : (sebelumnya.CHROME_ARGS || '');
  const chromeArgsList = chromeArgsRaw.split(',').map((a) => a.trim()).filter(Boolean);
  if (chromeArgsList.some((arg) => !arg.startsWith('-'))) {
    return res.status(400).json({ ok: false, error: 'Setiap argumen Chrome di CHROME_ARGS harus diawali tanda "-".' });
  }

  const portNum = Number(req.body.UI_PORT || PORT);
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
    return res.status(400).json({ ok: false, error: 'Port dashboard harus angka antara 1 sampai 65535.' });
  }

  const groupOnlyVal = req.body.GROUP_ONLY === true || req.body.GROUP_ONLY === 'true' || req.body.GROUP_ONLY === 'on';
  const autoStartVal = 'AUTO_START_BOT' in req.body
    ? (req.body.AUTO_START_BOT === true || req.body.AUTO_START_BOT === 'true' || req.body.AUTO_START_BOT === 'on')
    : (sebelumnya.AUTO_START_BOT === 'true');
  const autoReconnectVal = 'AUTO_RECONNECT' in req.body
    ? (req.body.AUTO_RECONNECT === true || req.body.AUTO_RECONNECT === 'true' || req.body.AUTO_RECONNECT === 'on')
    : (sebelumnya.AUTO_RECONNECT === undefined ? true : sebelumnya.AUTO_RECONNECT !== 'false');

  const prevPin = getUiPin();
  let nextPin = prevPin;
  if ('UI_PIN' in req.body) {
    const incomingPin = sanitizeEnvValue('UI_PIN', req.body.UI_PIN);
    if (req.body.CLEAR_UI_PIN === true || req.body.CLEAR_UI_PIN === 'true') {
      nextPin = '';
    } else if (incomingPin) {
      nextPin = incomingPin;
    }
  }

  writeEnvFile({
    BOT_PREFIX: prefix,
    OWNER_NUMBER: req.body.OWNER_NUMBER || '',
    CHROME_PATH: chromePath,
    CHROME_ARGS: chromeArgsList.join(','),
    GROUP_ONLY: groupOnlyVal ? 'true' : 'false',
    // Izin grup kini dari toggle per grup. Nilai lama sengaja dipertahankan
    // sebagai fallback bagi grup yang belum punya toggle tersimpan.
    ALLOWED_GROUPS: sebelumnya.ALLOWED_GROUPS || '',
    UI_PORT: String(portNum),
    UI_PIN: nextPin,
    AUTO_START_BOT: autoStartVal ? 'true' : 'false',
    AUTO_RECONNECT: autoReconnectVal ? 'true' : 'false',
  });

  if (!autoReconnectVal) cancelReconnect();

  if (nextPin !== prevPin) {
    sessions.clear();
  }

  const portChanged = portNum !== PORT;
  const message = portChanged
    ? 'Konfigurasi tersimpan. Klik Restart bot, lalu restart server (npm run ui) agar port baru aktif.'
    : 'Konfigurasi tersimpan. Klik Restart bot untuk menerapkan.';
  addLog(message);
  res.json({ ok: true, message, portChanged, pinChanged: nextPin !== prevPin });
}));

app.get('/api/commands', handle((req, res) => res.json(commandList())));

app.post('/api/commands', handle((req, res) => {
  const { error, value } = validateCommand(req.body);
  if (error) return res.status(400).json({ ok: false, error });

  const daftar = readCustomRaw();
  if (daftar.some((item) => String(item.name || '').toLowerCase() === value.name)) {
    return res.status(400).json({ ok: false, error: `Perintah "${value.name}" sudah ada.` });
  }

  daftar.push(value);
  writeCustomRaw(daftar);
  addLog(`Perintah kustom ditambahkan: ${value.name}`);
  res.json({ ok: true, message: 'Perintah berhasil ditambahkan.' });
}));

app.put('/api/commands/:name', handle((req, res) => {
  const lama = req.params.name.toLowerCase();
  const { error, value } = validateCommand(req.body);
  if (error) return res.status(400).json({ ok: false, error });

  const daftar = readCustomRaw();
  const index = daftar.findIndex((item) => String(item.name || '').toLowerCase() === lama);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Perintah kustom tidak ditemukan.' });
  if (daftar.some((item, i) => i !== index && String(item.name || '').toLowerCase() === value.name)) {
    return res.status(400).json({ ok: false, error: `Perintah "${value.name}" sudah ada.` });
  }

  daftar[index] = value;
  writeCustomRaw(daftar);
  addLog(`Perintah kustom diperbarui: ${value.name}`);
  res.json({ ok: true, message: 'Perintah berhasil diperbarui.' });
}));

app.delete('/api/commands/:name', handle((req, res) => {
  const nama = req.params.name.toLowerCase();
  const daftar = readCustomRaw();
  const tersisa = daftar.filter((item) => String(item.name || '').toLowerCase() !== nama);
  if (tersisa.length === daftar.length) {
    return res.status(404).json({ ok: false, error: 'Perintah kustom tidak ditemukan.' });
  }

  writeCustomRaw(tersisa);
  addLog(`Perintah kustom dihapus: ${nama}`);
  res.json({ ok: true, message: 'Perintah berhasil dihapus.' });
}));

app.put('/api/command-scopes/:name', handle((req, res) => {
  const nama = String(req.params.name || '').toLowerCase();
  if (!Object.hasOwn(builtIns, nama)) {
    return res.status(404).json({ ok: false, error: 'Perintah bawaan tidak ditemukan.' });
  }
  const scope = String(req.body?.scope || '');
  if (!commandScopes.SCOPES.includes(scope)) {
    return res.status(400).json({ ok: false, error: 'Pilihan tampilan perintah tidak valid.' });
  }

  commandScopes.setScope(nama, scope, builtIns);
  addLog(`Tampilan perintah bawaan "${nama}" diatur: ${commandScopes.SCOPE_LABELS[scope]}.`);
  res.json({ ok: true, scope, message: `Tampilan ${nama} disimpan (${commandScopes.SCOPE_LABELS[scope]}).` });
}));

app.patch('/api/commands/:name/toggle', handle((req, res) => {
  const nama = req.params.name.toLowerCase();
  const daftar = readCustomRaw();
  const index = daftar.findIndex((item) => String(item.name || '').toLowerCase() === nama);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Perintah kustom tidak ditemukan.' });

  const nextEnabled = typeof req.body?.enabled === 'boolean'
    ? req.body.enabled
    : daftar[index].enabled === false;
  daftar[index].enabled = nextEnabled;
  writeCustomRaw(daftar);
  addLog(`Perintah "${nama}" ${nextEnabled ? 'diaktifkan' : 'dinonaktifkan'}.`);
  res.json({ ok: true, enabled: nextEnabled, message: `Perintah ${nextEnabled ? 'diaktifkan' : 'dinonaktifkan'}.` });
}));

app.get('/api/settings', handle((req, res) => res.json(settingsService.readSettings())));

app.post('/api/settings', handle((req, res) => {
  const sekarang = settingsService.readSettings();
  const data = settingsService.writeSettings({
    rules: String(req.body.rules || ''),
    tagallAdminOnly: req.body.tagallAdminOnly === true || req.body.tagallAdminOnly === 'true',
    welcomeEnabled: req.body.welcomeEnabled === true || req.body.welcomeEnabled === 'true',
    welcomeMessage: String(req.body.welcomeMessage || '').slice(0, 4000),
    moderationEnabled: req.body.moderationEnabled === true || req.body.moderationEnabled === 'true',
    antiLinkEnabled: req.body.antiLinkEnabled === true || req.body.antiLinkEnabled === 'true',
    antiSpamEnabled: req.body.antiSpamEnabled === true || req.body.antiSpamEnabled === 'true',
    antiSpamMax: req.body.antiSpamMax ?? sekarang.antiSpamMax,
    antiSpamWindow: req.body.antiSpamWindow ?? sekarang.antiSpamWindow,
    linkWhitelist: String(req.body.linkWhitelist ?? sekarang.linkWhitelist ?? ''),
    moderationWarnMessage: String(req.body.moderationWarnMessage ?? sekarang.moderationWarnMessage ?? ''),
    adminOnlyCommands: req.body.adminOnlyCommands ?? sekarang.adminOnlyCommands,
    quietHoursEnabled: req.body.quietHoursEnabled === true || req.body.quietHoursEnabled === 'true',
    quietStart: String(req.body.quietStart ?? sekarang.quietStart ?? ''),
    quietEnd: String(req.body.quietEnd ?? sekarang.quietEnd ?? ''),
    ignoredNumbers: String(req.body.ignoredNumbers ?? sekarang.ignoredNumbers ?? ''),
    commandCooldownSeconds: req.body.commandCooldownSeconds ?? sekarang.commandCooldownSeconds,
    tagallCooldownSeconds: req.body.tagallCooldownSeconds ?? sekarang.tagallCooldownSeconds,
    autoReplyCooldownMinutes: req.body.autoReplyCooldownMinutes ?? sekarang.autoReplyCooldownMinutes,
  });
  addLog('Pengaturan grup disimpan dari dashboard.');
  res.json({ ok: true, message: 'Pengaturan grup tersimpan.', settings: data });
}));

app.get('/api/autoreplies', handle((req, res) => res.json(autoReply.readAutoRaw())));

app.post('/api/autoreplies', handle((req, res) => {
  const img = resolveImagePayload(req.body, 'ar');
  if (img.error) return res.status(400).json({ ok: false, error: img.error });
  const { error, value } = validateAuto({ ...req.body, image: img.file });
  if (error) {
    if (img.isNew) media.remove(img.file);
    return res.status(400).json({ ok: false, error });
  }

  const daftar = autoReply.readAutoRaw();
  const sig = autoRuleSignature(value);
  if (daftar.some((item) => autoRuleSignature(item) === sig)) {
    return res.status(400).json({ ok: false, error: `Kata kunci "${value.keyword}" untuk target yang sama sudah ada.` });
  }

  const item = { id: `ar-${Date.now()}`, ...value };
  daftar.push(item);
  autoReply.writeAutoRaw(daftar);
  addLog(`Auto-reply ditambahkan: ${value.keyword}`);
  res.json({ ok: true, message: 'Auto-reply berhasil ditambahkan.', item });
}));

app.put('/api/autoreplies/:id', handle((req, res) => {
  const daftar = autoReply.readAutoRaw();
  const index = daftar.findIndex((item) => item.id === req.params.id);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Auto-reply tidak ditemukan.' });

  const img = resolveImagePayload(req.body, 'ar', daftar[index].image);
  if (img.error) return res.status(400).json({ ok: false, error: img.error });
  const { error, value } = validateAuto({ ...req.body, image: img.file });
  if (error) {
    if (img.isNew) media.remove(img.file);
    return res.status(400).json({ ok: false, error });
  }
  const sig = autoRuleSignature(value);
  if (daftar.some((item, i) => i !== index && autoRuleSignature(item) === sig)) {
    return res.status(400).json({ ok: false, error: `Kata kunci "${value.keyword}" untuk target yang sama sudah ada.` });
  }

  daftar[index] = { ...daftar[index], ...value };
  autoReply.writeAutoRaw(daftar);
  if (img.replaced && img.replaced !== value.image) media.remove(img.replaced);
  addLog(`Auto-reply diperbarui: ${value.keyword}`);
  res.json({ ok: true, message: 'Auto-reply berhasil diperbarui.' });
}));

app.delete('/api/autoreplies/:id', handle((req, res) => {
  const daftar = autoReply.readAutoRaw();
  const dihapus = daftar.find((item) => item.id === req.params.id);
  const tersisa = daftar.filter((item) => item.id !== req.params.id);
  if (tersisa.length === daftar.length) {
    return res.status(404).json({ ok: false, error: 'Auto-reply tidak ditemukan.' });
  }

  autoReply.writeAutoRaw(tersisa);
  if (dihapus && dihapus.image) media.remove(dihapus.image);
  addLog('Auto-reply dihapus.');
  res.json({ ok: true, message: 'Auto-reply berhasil dihapus.' });
}));

app.patch('/api/autoreplies/:id/toggle', handle((req, res) => {
  const daftar = autoReply.readAutoRaw();
  const index = daftar.findIndex((item) => item.id === req.params.id);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Auto-reply tidak ditemukan.' });

  const nextEnabled = typeof req.body?.enabled === 'boolean'
    ? req.body.enabled
    : daftar[index].enabled === false;
  daftar[index].enabled = nextEnabled;
  autoReply.writeAutoRaw(daftar);
  addLog(`Auto-reply "${daftar[index].keyword}" ${nextEnabled ? 'diaktifkan' : 'dinonaktifkan'}.`);
  res.json({ ok: true, enabled: nextEnabled, message: `Auto-reply ${nextEnabled ? 'diaktifkan' : 'dinonaktifkan'}.` });
}));

// ---------- Balas AI ----------
app.get('/api/ai', handle((req, res) => res.json(aiReply.readForUi())));

app.post('/api/ai', handle((req, res) => {
  const { error, value } = aiReply.update(req.body);
  if (error) return res.status(400).json({ ok: false, error });
  addLog(`Balas AI ${value.enabled ? 'diaktifkan' : 'dinonaktifkan'} (${value.model}).`);
  res.json({ ok: true, message: 'Pengaturan balas AI tersimpan.', config: aiReply.readForUi() });
}));

app.post('/api/ai/test', handle(async (req, res) => {
  const wait = actionCooldown('ai-test');
  if (wait) return res.status(429).json({ ok: false, error: `Tunggu ${wait} detik sebelum menguji lagi.` });
  try {
    const reply = await aiReply.generate('Halo! Balas dengan satu kalimat singkat.', { ignoreEnabled: true });
    res.json({ ok: true, reply });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
}));

// ---------- Broadcast terjadwal ----------
app.get('/api/broadcasts', handle((req, res) => res.json(broadcasts.readAll())));

app.post('/api/broadcasts', handle((req, res) => {
  const img = resolveImagePayload(req.body, 'bc');
  if (img.error) return res.status(400).json({ ok: false, error: img.error });
  const { error, value } = broadcasts.validate({ ...req.body, image: img.file });
  if (error) {
    if (img.isNew) media.remove(img.file);
    return res.status(400).json({ ok: false, error });
  }

  const daftar = broadcasts.readAll();
  const item = { id: `bc-${Date.now()}`, ...value, lastRun: null, lastRunDate: null, sent: false };
  daftar.push(item);
  broadcasts.writeAll(daftar);
  addLog(`Broadcast ditambahkan: ${value.name}`);
  res.json({ ok: true, message: 'Broadcast berhasil ditambahkan.', item });
}));

app.put('/api/broadcasts/:id', handle((req, res) => {
  const daftar = broadcasts.readAll();
  const index = daftar.findIndex((item) => item.id === req.params.id);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Broadcast tidak ditemukan.' });

  const prev = daftar[index];
  const img = resolveImagePayload(req.body, 'bc', prev.image);
  if (img.error) return res.status(400).json({ ok: false, error: img.error });
  const { error, value } = broadcasts.validate({ ...req.body, image: img.file });
  if (error) {
    if (img.isNew) media.remove(img.file);
    return res.status(400).json({ ok: false, error });
  }
  const scheduleChanged = prev.type !== value.type || prev.value !== value.value;
  const targetChanged = prev.chatId !== value.chatId || prev.message !== value.message || prev.image !== value.image;
  // Jadwal berubah -> reset jadwal. Broadcast "once" yang pesan/targetnya diubah
  // dianggap pengiriman baru, tetapi broadcast harian tetap simpan lastRunDate.
  const resetSent = scheduleChanged || (prev.type === 'once' && targetChanged);
  daftar[index] = {
    ...prev,
    ...value,
    lastRun: scheduleChanged ? null : (prev.lastRun || null),
    lastRunDate: scheduleChanged ? null : (prev.lastRunDate || null),
    sent: resetSent ? false : Boolean(prev.sent),
  };
  if (resetSent) delete daftar[index].failedTargets;
  delete daftar[index].lastErrorAt;

  broadcasts.writeAll(daftar);
  if (img.replaced && img.replaced !== value.image) media.remove(img.replaced);
  addLog(`Broadcast diperbarui: ${value.name}`);
  res.json({ ok: true, message: 'Broadcast berhasil diperbarui.' });
}));

app.delete('/api/broadcasts/:id', handle((req, res) => {
  const daftar = broadcasts.readAll();
  const dihapus = daftar.find((item) => item.id === req.params.id);
  const tersisa = daftar.filter((item) => item.id !== req.params.id);
  if (tersisa.length === daftar.length) {
    return res.status(404).json({ ok: false, error: 'Broadcast tidak ditemukan.' });
  }

  pendingBroadcasts.delete(req.params.id);
  broadcasts.writeAll(tersisa);
  if (dihapus && dihapus.image) media.remove(dihapus.image);
  addLog('Broadcast dihapus.');
  res.json({ ok: true, message: 'Broadcast berhasil dihapus.' });
}));

app.patch('/api/broadcasts/:id/toggle', handle((req, res) => {
  const daftar = broadcasts.readAll();
  const index = daftar.findIndex((item) => item.id === req.params.id);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Broadcast tidak ditemukan.' });

  const nextEnabled = typeof req.body?.enabled === 'boolean'
    ? req.body.enabled
    : daftar[index].enabled === false;
  daftar[index].enabled = nextEnabled;
  delete daftar[index].lastErrorAt;
  if (!nextEnabled) {
    pendingBroadcasts.delete(req.params.id);
  } else if (daftar[index].type === 'once' && daftar[index].sent) {
    // Aktifkan ulang broadcast sekali jalan yang sudah terkirim.
    daftar[index].sent = false;
    daftar[index].lastRun = null;
    daftar[index].lastRunDate = null;
    delete daftar[index].failedTargets;
  }
  broadcasts.writeAll(daftar);
  addLog(`Broadcast "${daftar[index].name}" ${nextEnabled ? 'diaktifkan' : 'dinonaktifkan'}.`);
  res.json({ ok: true, enabled: nextEnabled, message: `Broadcast ${nextEnabled ? 'diaktifkan' : 'dinonaktifkan'}.` });
}));

app.post('/api/broadcasts/:id/test', handle((req, res) => {
  if (!child || !child.connected || botState !== 'ready') {
    return res.status(400).json({ ok: false, error: 'Bot belum aktif.' });
  }
  const item = broadcasts.readAll().find((b) => b.id === req.params.id);
  if (!item) return res.status(404).json({ ok: false, error: 'Broadcast tidak ditemukan.' });
  const wait = actionCooldown(`broadcast-test:${req.params.id}`);
  if (wait) return res.status(429).json({ ok: false, error: `Tunggu ${wait} detik sebelum menguji lagi.` });

  child.send({ type: 'broadcast', chatId: item.chatId, message: item.message, image: item.image });
  addLog(`Broadcast "${item.name}" diuji manual.`);
  res.json({ ok: true, message: 'Broadcast uji dikirim.' });
}));

// ---------- Pengaturan per grup ----------
app.get('/api/groups', handle((req, res) => {
  const semua = groupSettings.readAll();
  const ids = new Set([...knownGroups.map((g) => g.id), ...Object.keys(semua)]);
  const daftar = [...ids].map((id) => {
    const diketahui = knownGroups.find((g) => g.id === id) || {};
    return {
      id,
      name: diketahui.name || id.split('@')[0],
      participants: diketahui.participants || 0,
      allowed: groupAccess.isAllowed(id),
      settings: semua[id] || {},
      commands: groupContent.readCommands(id),
      autoReplies: groupContent.readAuto(id),
    };
  });
  res.json(daftar);
}));

app.put('/api/groups/:id', handle((req, res) => {
  const groupId = String(req.params.id || '').trim();
  if (!isValidGroupId(groupId)) {
    return res.status(400).json({ ok: false, error: 'ID grup tidak valid.' });
  }

  const perubahan = {};
  if ('prefix' in req.body) {
    const prefix = String(req.body.prefix || '').trim();
    if (prefix.length > 5 || /\s/.test(prefix)) {
      return res.status(400).json({ ok: false, error: 'Prefix maksimal 5 karakter tanpa spasi.' });
    }
    perubahan.prefix = prefix;
  }
  if ('rules' in req.body) perubahan.rules = String(req.body.rules || '');
  if ('enabled' in req.body) {
    perubahan.enabled = req.body.enabled === true || req.body.enabled === 'true';
  }
  if ('tagallAdminOnly' in req.body) {
    const nilai = req.body.tagallAdminOnly;
    if (nilai === true || nilai === 'true') perubahan.tagallAdminOnly = true;
    else if (nilai === false || nilai === 'false') perubahan.tagallAdminOnly = false;
    else perubahan.tagallAdminOnly = undefined; // pakai pengaturan global
  }
  if ('welcomeEnabled' in req.body) {
    const nilai = req.body.welcomeEnabled;
    if (nilai === true || nilai === 'true') perubahan.welcomeEnabled = true;
    else if (nilai === false || nilai === 'false') perubahan.welcomeEnabled = false;
    else perubahan.welcomeEnabled = undefined; // pakai pengaturan global
  }
  if ('welcomeMessage' in req.body) {
    perubahan.welcomeMessage = String(req.body.welcomeMessage || '').slice(0, 4000);
  }
  // Override moderasi per grup: true/false = paksa, nilai lain = ikut global.
  for (const kunci of ['moderationEnabled', 'antiLinkEnabled', 'antiSpamEnabled']) {
    if (!(kunci in req.body)) continue;
    const nilai = req.body[kunci];
    if (nilai === true || nilai === 'true') perubahan[kunci] = true;
    else if (nilai === false || nilai === 'false') perubahan[kunci] = false;
    else perubahan[kunci] = undefined;
  }
  if ('adminOnlyCommands' in req.body) {
    const daftar = settingsService.normalizeCommandList(req.body.adminOnlyCommands);
    perubahan.adminOnlyCommands = daftar.length ? daftar : undefined;
  }
  const settings = groupSettings.update(groupId, perubahan);
  addLog(`Pengaturan grup disimpan: ${groupId}`);
  res.json({ ok: true, message: 'Pengaturan grup tersimpan.', settings });
}));

app.delete('/api/groups/:id', handle((req, res) => {
  if (!isValidGroupId(req.params.id)) {
    return res.status(400).json({ ok: false, error: 'ID grup tidak valid.' });
  }
  groupSettings.remove(req.params.id);
  addLog(`Pengaturan grup dihapus: ${req.params.id}`);
  res.json({ ok: true, message: 'Pengaturan grup dihapus (kembali ke global).' });
}));

// ---------- Perintah & auto-reply khusus grup ----------
function idGrupDariParam(req, res) {
  const id = String(req.params.id || '').trim();
  if (!isValidGroupId(id)) {
    res.status(400).json({ ok: false, error: 'ID grup tidak valid.' });
    return null;
  }
  return id;
}

app.get('/api/groups/:id/commands', handle((req, res) => {
  const id = idGrupDariParam(req, res);
  if (!id) return;
  res.json(groupContent.readCommands(id));
}));

app.post('/api/groups/:id/commands', handle((req, res) => {
  const id = idGrupDariParam(req, res);
  if (!id) return;
  const { error, value } = validateCommand(req.body);
  if (error) return res.status(400).json({ ok: false, error });
  const daftar = groupContent.readCommands(id);
  if (daftar.some((item) => String(item.name || '').toLowerCase() === value.name)) {
    return res.status(400).json({ ok: false, error: `Perintah "${value.name}" sudah ada di grup ini.` });
  }
  if (daftar.length >= groupContent.MAX_ITEMS) {
    return res.status(400).json({ ok: false, error: `Maksimal ${groupContent.MAX_ITEMS} perintah per grup.` });
  }
  daftar.push(value);
  groupContent.writeCommands(id, daftar);
  addLog(`Perintah grup "${value.name}" ditambahkan: ${id}`);
  res.json({ ok: true, message: 'Perintah grup ditambahkan.', item: value });
}));

app.put('/api/groups/:id/commands/:name', handle((req, res) => {
  const id = idGrupDariParam(req, res);
  if (!id) return;
  const nama = String(req.params.name || '').toLowerCase();
  const daftar = groupContent.readCommands(id);
  const index = daftar.findIndex((item) => String(item.name || '').toLowerCase() === nama);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Perintah grup tidak ditemukan.' });
  const { error, value } = validateCommand(req.body);
  if (error) return res.status(400).json({ ok: false, error });
  if (daftar.some((item, i) => i !== index && String(item.name || '').toLowerCase() === value.name)) {
    return res.status(400).json({ ok: false, error: `Perintah "${value.name}" sudah ada di grup ini.` });
  }
  daftar[index] = value;
  groupContent.writeCommands(id, daftar);
  addLog(`Perintah grup "${value.name}" diperbarui: ${id}`);
  res.json({ ok: true, message: 'Perintah grup diperbarui.', item: value });
}));

app.patch('/api/groups/:id/commands/:name/toggle', handle((req, res) => {
  const id = idGrupDariParam(req, res);
  if (!id) return;
  const nama = String(req.params.name || '').toLowerCase();
  const daftar = groupContent.readCommands(id);
  const index = daftar.findIndex((item) => String(item.name || '').toLowerCase() === nama);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Perintah grup tidak ditemukan.' });
  const enabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : daftar[index].enabled === false;
  daftar[index].enabled = enabled;
  groupContent.writeCommands(id, daftar);
  res.json({ ok: true, enabled });
}));

app.delete('/api/groups/:id/commands/:name', handle((req, res) => {
  const id = idGrupDariParam(req, res);
  if (!id) return;
  const nama = String(req.params.name || '').toLowerCase();
  const daftar = groupContent.readCommands(id)
    .filter((item) => String(item.name || '').toLowerCase() !== nama);
  groupContent.writeCommands(id, daftar);
  addLog(`Perintah grup "${nama}" dihapus: ${id}`);
  res.json({ ok: true, message: 'Perintah grup dihapus.' });
}));

app.get('/api/groups/:id/autoreplies', handle((req, res) => {
  const id = idGrupDariParam(req, res);
  if (!id) return;
  res.json(groupContent.readAuto(id));
}));

app.post('/api/groups/:id/autoreplies', handle((req, res) => {
  const id = idGrupDariParam(req, res);
  if (!id) return;
  const img = resolveImagePayload(req.body, 'ga');
  if (img.error) return res.status(400).json({ ok: false, error: img.error });
  const { error, value } = validateAuto({ ...req.body, image: img.file, scope: 'selected', targets: [id] });
  if (error) {
    if (img.isNew) media.remove(img.file);
    return res.status(400).json({ ok: false, error });
  }
  const daftar = groupContent.readAuto(id);
  if (daftar.some((item) => autoRuleSignature(item) === autoRuleSignature(value))) {
    return res.status(400).json({ ok: false, error: `Auto-reply "${value.keyword}" sudah ada di grup ini.` });
  }
  if (daftar.length >= groupContent.MAX_ITEMS) {
    return res.status(400).json({ ok: false, error: `Maksimal ${groupContent.MAX_ITEMS} auto-reply per grup.` });
  }
  const item = { id: `ga-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`, ...value };
  daftar.push(item);
  groupContent.writeAuto(id, daftar);
  addLog(`Auto-reply grup "${value.keyword}" ditambahkan: ${id}`);
  res.json({ ok: true, message: 'Auto-reply grup ditambahkan.', item });
}));

app.put('/api/groups/:id/autoreplies/:autoId', handle((req, res) => {
  const id = idGrupDariParam(req, res);
  if (!id) return;
  const autoId = String(req.params.autoId || '');
  const daftar = groupContent.readAuto(id);
  const index = daftar.findIndex((item) => String(item.id) === autoId);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Auto-reply grup tidak ditemukan.' });
  const img = resolveImagePayload(req.body, 'ga', daftar[index].image);
  if (img.error) return res.status(400).json({ ok: false, error: img.error });
  const { error, value } = validateAuto({ ...req.body, image: img.file, scope: 'selected', targets: [id] });
  if (error) {
    if (img.isNew) media.remove(img.file);
    return res.status(400).json({ ok: false, error });
  }
  if (daftar.some((item, i) => i !== index && autoRuleSignature(item) === autoRuleSignature(value))) {
    return res.status(400).json({ ok: false, error: `Auto-reply "${value.keyword}" sudah ada di grup ini.` });
  }
  daftar[index] = { id: autoId, ...value };
  groupContent.writeAuto(id, daftar);
  if (img.replaced && img.replaced !== value.image) media.remove(img.replaced);
  addLog(`Auto-reply grup "${value.keyword}" diperbarui: ${id}`);
  res.json({ ok: true, message: 'Auto-reply grup diperbarui.', item: daftar[index] });
}));

app.patch('/api/groups/:id/autoreplies/:autoId/toggle', handle((req, res) => {
  const id = idGrupDariParam(req, res);
  if (!id) return;
  const autoId = String(req.params.autoId || '');
  const daftar = groupContent.readAuto(id);
  const index = daftar.findIndex((item) => String(item.id) === autoId);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Auto-reply grup tidak ditemukan.' });
  const enabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : daftar[index].enabled === false;
  daftar[index].enabled = enabled;
  groupContent.writeAuto(id, daftar);
  res.json({ ok: true, enabled });
}));

app.delete('/api/groups/:id/autoreplies/:autoId', handle((req, res) => {
  const id = idGrupDariParam(req, res);
  if (!id) return;
  const autoId = String(req.params.autoId || '');
  const semua = groupContent.readAuto(id);
  const dihapus = semua.find((item) => String(item.id) === autoId);
  groupContent.writeAuto(id, semua.filter((item) => String(item.id) !== autoId));
  if (dihapus && dihapus.image) media.remove(dihapus.image);
  addLog(`Auto-reply grup dihapus: ${id}`);
  res.json({ ok: true, message: 'Auto-reply grup dihapus.' });
}));

// ---------- Statistik ----------
app.get('/api/stats', handle((req, res) => {
  const ringkasan = stats.summaryCached();
  const groupNames = {};
  for (const grup of knownGroups) groupNames[grup.id] = grup.name;
  res.json({ ...ringkasan, groupNames });
}));

// ---------- Riwayat moderasi ----------
app.get('/api/moderation-log', handle((req, res) => {
  const groupNames = {};
  for (const grup of knownGroups) groupNames[grup.id] = grup.name;
  res.json(moderationLog.readAll().map((entry) => ({
    ...entry,
    chatName: groupNames[entry.chatId] || '',
  })));
}));

app.delete('/api/moderation-log', handle((req, res) => {
  moderationLog.clear();
  addLog('Riwayat moderasi dibersihkan dari dashboard.');
  res.json({ ok: true, message: 'Riwayat moderasi dibersihkan.' });
}));

// ---------- Hapus konfigurasi global ----------
app.post('/api/reset-config', handle((req, res) => {
  if (String(req.body?.confirm || '').trim().toUpperCase() !== 'HAPUS') {
    return res.status(400).json({ ok: false, error: 'Ketik HAPUS untuk mengonfirmasi penghapusan konfigurasi global.' });
  }
  const wait = actionCooldown('reset-config');
  if (wait) return res.status(429).json({ ok: false, error: `Tunggu ${wait} detik sebelum mengulang.` });

  // Hanya konfigurasi global; pengaturan per grup, statistik, dan .env tidak disentuh.
  for (const item of autoReply.readAutoRaw()) if (item.image) media.remove(item.image);
  for (const item of broadcasts.readAll()) if (item.image) media.remove(item.image);
  settingsService.writeSettings({});
  writeCustomRaw([]);
  autoReply.writeAutoRaw([]);
  broadcasts.writeAll([]);
  pendingBroadcasts.clear();
  addLog('Konfigurasi global dihapus: pengaturan, perintah kustom, auto-reply, dan broadcast.');
  res.json({
    ok: true,
    message: 'Konfigurasi global dihapus. Statistik, pengaturan per grup, dan .env tidak berubah.',
  });
}));

// Gambar auto-reply/broadcast disimpan di data/media dan disajikan ke dashboard.
app.get('/api/media/:file', (req, res) => {
  const full = media.resolve(req.params.file);
  if (!full) return res.status(404).json({ ok: false, error: 'Gambar tidak ditemukan.' });
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(full);
});

// ---------- Backup & restore ----------
app.get('/api/backup', handle((req, res) => {
  res.json({
    version: 2,
    exportedAt: new Date().toISOString(),
    // PIN sengaja dikosongkan agar backup aman dibagikan.
    env: { ...readEnvFile(), UI_PIN: '' },
    hasUiPin: Boolean(getUiPin()),
    data: {
      customCommands: readCustomRaw(),
      commandScopes: commandScopes.readRaw(),
      autoReplies: autoReply.readAutoRaw(),
      settings: settingsService.readSettings(),
      broadcasts: broadcasts.readAll(),
      groupSettings: groupSettings.readAll(),
      groupCommands: groupContent.readMap(groupContent.COMMANDS_FILE),
      groupAutoReplies: groupContent.readMap(groupContent.AUTO_FILE),
      stats: stats.exportData(),
    },
  });
}));

app.post('/api/restore', handle((req, res) => {
  const payload = req.body;
  if (!payload || typeof payload !== 'object' || !payload.data || typeof payload.data !== 'object') {
    return res.status(400).json({ ok: false, error: 'Format backup tidak valid.' });
  }

  const data = payload.data;
  if (payload.env && typeof payload.env === 'object') {
    const currentEnv = readEnvFile();
    const mergedEnv = {};
    for (const key of ENV_KEYS) {
      mergedEnv[key] = Object.hasOwn(payload.env, key) ? payload.env[key] : (currentEnv[key] ?? '');
    }
    // Backup sengaja tidak menyimpan PIN. Jangan menimpa PIN yang sedang aktif.
    if (!String(payload.env.UI_PIN || '').trim()) mergedEnv.UI_PIN = currentEnv.UI_PIN || '';

    const prefix = sanitizeEnvValue('BOT_PREFIX', mergedEnv.BOT_PREFIX || '!');
    if (!prefix || prefix.length > 5 || /\s/.test(prefix)) {
      return res.status(400).json({ ok: false, error: 'Prefix pada backup tidak valid.' });
    }
    const chromePath = sanitizeEnvValue('CHROME_PATH', mergedEnv.CHROME_PATH);
    if (!isValidChromePath(chromePath)) {
      return res.status(400).json({ ok: false, error: 'CHROME_PATH pada backup tidak valid.' });
    }
    const chromeArgsRaw = sanitizeEnvValue('CHROME_ARGS', mergedEnv.CHROME_ARGS);
    const chromeArgsList = chromeArgsRaw.split(',').map((a) => a.trim()).filter(Boolean);
    if (chromeArgsList.some((arg) => !arg.startsWith('-'))) {
      return res.status(400).json({ ok: false, error: 'CHROME_ARGS pada backup tidak valid.' });
    }
    const portNum = Number(mergedEnv.UI_PORT || PORT);
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      return res.status(400).json({ ok: false, error: 'UI_PORT pada backup tidak valid.' });
    }
    mergedEnv.BOT_PREFIX = prefix;
    mergedEnv.CHROME_PATH = chromePath;
    mergedEnv.CHROME_ARGS = chromeArgsList.join(',');
    mergedEnv.UI_PORT = String(portNum);
    writeEnvFile(mergedEnv);
    sessions.clear();
  }

  if (Array.isArray(data.customCommands)) {
    const validCommands = [];
    const seen = new Set();
    for (const item of data.customCommands) {
      const { value } = validateCommand(item);
      if (value && !seen.has(value.name)) {
        seen.add(value.name);
        validCommands.push(value);
      }
    }
    writeCustomRaw(validCommands);
  }

  if (data.commandScopes && typeof data.commandScopes === 'object' && !Array.isArray(data.commandScopes)) {
    const cleaned = Object.create(null);
    for (const [name, scope] of Object.entries(data.commandScopes)) {
      if (Object.hasOwn(builtIns, name)) cleaned[name] = scope;
    }
    commandScopes.writeAll(cleaned);
  }

  if (Array.isArray(data.autoReplies)) {
    const validReplies = [];
    const seenSig = new Set();
    for (let i = 0; i < data.autoReplies.length; i++) {
      const item = data.autoReplies[i];
      const { value } = validateAuto(item);
      if (!value) continue;
      const sig = autoRuleSignature(value);
      if (!seenSig.has(sig)) {
        seenSig.add(sig);
        validReplies.push({
          id: typeof item.id === 'string' && item.id ? item.id : `ar-${Date.now()}-${i}`,
          ...value,
        });
      }
    }
    autoReply.writeAutoRaw(validReplies);
  }

  if (data.settings && typeof data.settings === 'object') {
    settingsService.writeSettings(data.settings);
  }

  if (Array.isArray(data.broadcasts)) {
    const validBc = [];
    for (let i = 0; i < data.broadcasts.length; i++) {
      const item = data.broadcasts[i];
      const { value } = broadcasts.validate(item);
      if (value) {
        validBc.push({
          id: typeof item.id === 'string' && item.id ? item.id : `bc-${Date.now()}-${i}`,
          ...value,
          lastRun: item.lastRun || null,
          lastRunDate: item.lastRunDate || null,
          sent: Boolean(item.sent),
        });
      }
    }
    broadcasts.writeAll(validBc);
  }

  if (data.groupSettings && typeof data.groupSettings === 'object' && !Array.isArray(data.groupSettings)) {
    const cleaned = Object.create(null);
    for (const [id, val] of Object.entries(data.groupSettings)) {
      if (!id || !val || typeof val !== 'object') continue;
      if (!isValidGroupId(id)) continue;
      cleaned[id] = {
        prefix: String(val.prefix || '').trim().slice(0, 5),
        rules: String(val.rules || ''),
        ...(typeof val.enabled === 'boolean' ? { enabled: val.enabled } : {}),
        ...(typeof val.tagallAdminOnly === 'boolean' ? { tagallAdminOnly: val.tagallAdminOnly } : {}),
        ...(typeof val.welcomeEnabled === 'boolean' ? { welcomeEnabled: val.welcomeEnabled } : {}),
        ...(typeof val.welcomeMessage === 'string' ? { welcomeMessage: val.welcomeMessage.slice(0, 4000) } : {}),
        ...(typeof val.moderationEnabled === 'boolean' ? { moderationEnabled: val.moderationEnabled } : {}),
        ...(typeof val.antiLinkEnabled === 'boolean' ? { antiLinkEnabled: val.antiLinkEnabled } : {}),
        ...(typeof val.antiSpamEnabled === 'boolean' ? { antiSpamEnabled: val.antiSpamEnabled } : {}),
        ...(Array.isArray(val.adminOnlyCommands)
          ? { adminOnlyCommands: settingsService.normalizeCommandList(val.adminOnlyCommands) }
          : {}),
      };
    }
    groupSettings.writeAll(cleaned);
  }

  if (data.groupCommands && typeof data.groupCommands === 'object' && !Array.isArray(data.groupCommands)) {
    const semua = Object.create(null);
    for (const [id, daftar] of Object.entries(data.groupCommands)) {
      if (!isValidGroupId(id) || !Array.isArray(daftar)) continue;
      semua[id] = groupContent.sanitizeCommands(daftar);
    }
    groupContent.writeMap(groupContent.COMMANDS_FILE, semua);
  }

  if (data.groupAutoReplies && typeof data.groupAutoReplies === 'object' && !Array.isArray(data.groupAutoReplies)) {
    const semua = Object.create(null);
    for (const [id, daftar] of Object.entries(data.groupAutoReplies)) {
      if (!isValidGroupId(id) || !Array.isArray(daftar)) continue;
      semua[id] = groupContent.sanitizeAuto(daftar, id);
    }
    groupContent.writeMap(groupContent.AUTO_FILE, semua);
  }

  if (data.stats && typeof data.stats === 'object') {
    if (child) {
      // Biarkan proses bot yang menulis ke disk agar flush-nya tidak menimpa restore.
      pendingStatsSync = data.stats;
      try {
        if (child.connected) {
          child.send({ type: 'stats_replace', stats: data.stats });
          pendingStatsSync = null;
        }
      } catch (_) {}
    } else {
      stats.replace(data.stats, true);
    }
  }

  addLog('Backup berhasil dipulihkan. Restart bot untuk menerapkan .env.');
  res.json({ ok: true, message: 'Data berhasil dipulihkan. Klik Restart jika ada perubahan .env.' });
}));

app.use('/api', (req, res) => {
  res.status(404).json({ ok: false, error: 'Endpoint API tidak ditemukan.' });
});

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; " +
      "script-src 'self' 'sha256-Tbfj3A1113TI4qtLtBtDhA5cCiovyOcoUBu0x3fQiqk='; " +
      "connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
  );
  next();
});
app.use((req, res, next) => {
  if (!getUiPin() && !isLocalRequest(req)) {
    return res.status(403).type('text/plain').send('Akses jarak jauh diblokir. Atur UI_PIN dari perangkat lokal.');
  }
  next();
});
app.use(express.static(PUBLIC_DIR));
app.use((req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Dashboard bot WhatsApp: http://localhost:${PORT}`);
    addLog(`Dashboard berjalan di port ${PORT}.`);

    if (readEnvFile().AUTO_START_BOT === 'true') {
      addLog('AUTO_START_BOT=true — menjalankan bot otomatis.');
      startBot();
    }
  });

  // Saat dashboard dihentikan (Ctrl+C / SIGTERM), tutup bot & Chromium lebih dulu
  // agar folder sesi tidak tertinggal dalam keadaan terkunci.
  const berhentiRapi = () => {
    stopBot('server-exit').finally(() => process.exit(0));
  };
  process.on('SIGINT', berhentiRapi);
  process.on('SIGTERM', berhentiRapi);
}

module.exports = { app, readEnvFile, writeEnvFile, sanitizeEnvValue, validateCommand, validateAuto };
