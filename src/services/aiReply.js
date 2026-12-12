const fs = require('fs');
const path = require('path');
const { writeJsonAtomic } = require('./jsonFile');

const FILE = path.join(__dirname, '..', '..', 'data', 'ai-config.json');
const USAGE_FILE = path.join(__dirname, '..', '..', 'data', 'ai-usage.json');
const MAX_HISTORY = 12; // 6 pasang pesan pengguna + balasan
const COOLDOWN_MS = 3000;
const TIMEOUT_MS = 30000;

const DEFAULT_PROMPT =
  'Kamu adalah asisten WhatsApp yang ramah dan membantu. Jawab dengan singkat, jelas, ' +
  'dan memakai bahasa yang sama dengan pengguna. Jangan mengarang informasi yang tidak kamu ketahui.';

const DEFAULTS = {
  enabled: false,
  scope: 'private', // private | groups | all
  baseUrl: 'https://api.z.ai/api/paas/v4',
  model: 'glm-4-flash',
  apiKey: '',
  systemPrompt: DEFAULT_PROMPT,
  maxTokens: 500,
  dailyLimit: 0, // 0 = tanpa batas
};

const histories = new Map(); // chatId -> [{ role, content }]
const lastReplyAt = new Map(); // chatId -> timestamp
const inFlight = new Set();

function clean(value, max = 4000) {
  return String(value ?? '').replace(/\0/g, '').trim().slice(0, max);
}

function sanitizeBaseUrl(raw) {
  const url = clean(raw, 300).replace(/\/+$/, '');
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
  } catch (_) {
    return '';
  }
  return url;
}

function readRaw() {
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Gagal membaca konfigurasi balas AI:', err.message);
  }
  const src = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  const maxTokens = Number(src.maxTokens);
  const dailyLimit = Number(src.dailyLimit);

  return {
    enabled: src.enabled === true || src.enabled === 'true',
    scope: ['private', 'groups', 'all'].includes(src.scope) ? src.scope : DEFAULTS.scope,
    baseUrl: sanitizeBaseUrl(src.baseUrl) || DEFAULTS.baseUrl,
    model: clean(src.model, 100) || DEFAULTS.model,
    apiKey: clean(src.apiKey, 500),
    systemPrompt: clean(src.systemPrompt, 4000) || DEFAULT_PROMPT,
    maxTokens: Number.isInteger(maxTokens) && maxTokens >= 50 && maxTokens <= 2000 ? maxTokens : DEFAULTS.maxTokens,
    dailyLimit: Number.isInteger(dailyLimit) && dailyLimit >= 0 && dailyLimit <= 1000 ? dailyLimit : DEFAULTS.dailyLimit,
  };
}

function writeRaw(config) {
  writeJsonAtomic(FILE, config);
}

// Konfigurasi untuk dashboard: API key tidak pernah dikirim utuh ke browser.
function readForUi() {
  const config = readRaw();
  return {
    enabled: config.enabled,
    scope: config.scope,
    baseUrl: config.baseUrl,
    model: config.model,
    systemPrompt: config.systemPrompt,
    maxTokens: config.maxTokens,
    dailyLimit: config.dailyLimit,
    hasApiKey: Boolean(config.apiKey),
  };
}

function update(payload) {
  const body = payload && typeof payload === 'object' ? payload : {};
  const current = readRaw();

  const enabled = body.enabled === true || body.enabled === 'true';
  const scope = ['private', 'groups', 'all'].includes(body.scope) ? body.scope : current.scope;
  const baseUrl = sanitizeBaseUrl(body.baseUrl ?? current.baseUrl);
  if (!baseUrl) return { error: 'Base URL API tidak valid. Gunakan alamat http/https tanpa garis miring di akhir.' };

  const model = clean(body.model, 100) || current.model;
  if (!model) return { error: 'Nama model AI wajib diisi.' };

  let apiKey = current.apiKey;
  if (body.removeApiKey === true || body.removeApiKey === 'true') {
    apiKey = '';
  } else if (typeof body.apiKey === 'string' && body.apiKey.trim()) {
    apiKey = clean(body.apiKey, 500);
  }

  const systemPrompt = 'systemPrompt' in body
    ? (clean(body.systemPrompt, 4000) || DEFAULT_PROMPT)
    : current.systemPrompt;

  if (enabled && !apiKey) {
    return { error: 'Isi API key terlebih dahulu untuk mengaktifkan balas AI.' };
  }

  let dailyLimit = current.dailyLimit;
  if ('dailyLimit' in body) {
    const angka = Math.trunc(Number(body.dailyLimit));
    if (!Number.isFinite(angka) || angka < 0 || angka > 1000) {
      return { error: 'Batas balasan AI harus bilangan bulat 0–1000 (0 = tanpa batas).' };
    }
    dailyLimit = angka;
  }

  const next = { enabled, scope, baseUrl, model, apiKey, systemPrompt, maxTokens: current.maxTokens, dailyLimit };
  writeRaw(next);
  return { value: next };
}

function isGroupChat(chatId) {
  return String(chatId || '').endsWith('@g.us');
}

function shouldReply(chatId) {
  const config = readRaw();
  if (!config.enabled || !config.apiKey) return false;
  if (config.scope === 'private') return !isGroupChat(chatId);
  if (config.scope === 'groups') return isGroupChat(chatId);
  return true;
}

function historyFor(chatId) {
  return histories.get(chatId) || [];
}

// Memanggil endpoint OpenAI-compatible /chat/completions tanpa SDK tambahan.
async function generate(text, options = {}) {
  const config = readRaw();
  if (!options.ignoreEnabled && !config.enabled) throw new Error('Balas AI belum diaktifkan.');
  if (!config.apiKey) throw new Error('API key AI belum diatur.');

  const input = clean(text, 4000);
  if (!input) throw new Error('Pesan kosong tidak bisa dibalas AI.');

  const messages = [];
  if (config.systemPrompt) messages.push({ role: 'system', content: config.systemPrompt });
  for (const item of Array.isArray(options.history) ? options.history : []) {
    if (!item || !['user', 'assistant'].includes(item.role) || !item.content) continue;
    messages.push({ role: item.role, content: clean(item.content, 2000) });
  }
  messages.push({ role: 'user', content: input });

  const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(TIMEOUT_MS)
    : undefined;

  let res;
  try {
    res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.7,
        max_tokens: config.maxTokens,
      }),
      signal,
    });
  } catch (err) {
    if (err && err.name === 'TimeoutError') throw new Error('AI tidak merespons dalam 30 detik.');
    throw new Error(`Gagal menghubungi layanan AI: ${err.message}`);
  }

  const raw = await res.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch (_) {
    data = null;
  }

  if (!res.ok) {
    const detail = data?.error?.message || data?.message || raw.slice(0, 200);
    if (res.status === 401 || res.status === 403) {
      throw new Error('API key AI ditolak oleh penyedia layanan (401/403).');
    }
    if (res.status === 429) {
      throw new Error('Batas permintaan AI tercapai (429). Coba lagi beberapa saat.');
    }
    throw new Error(`AI error ${res.status}${detail ? `: ${detail}` : ''}`);
  }

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('AI tidak mengembalikan balasan.');
  }
  return content.trim().slice(0, 4000);
}

// Pemakaian harian per chat disimpan agar batas tetap berlaku setelah restart.
function usageDate() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function readUsage() {
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(USAGE_FILE, 'utf8'));
  } catch (_) {
    return { date: usageDate(), chats: {} };
  }
  const date = usageDate();
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed.date !== date) {
    return { date, chats: {} };
  }
  return {
    date,
    chats: parsed.chats && typeof parsed.chats === 'object' && !Array.isArray(parsed.chats) ? parsed.chats : {},
  };
}

function usageFor(chatId) {
  const usage = readUsage();
  return Number(usage.chats[chatId]) || 0;
}

function incrementUsage(chatId) {
  const usage = readUsage();
  usage.chats[chatId] = (Number(usage.chats[chatId]) || 0) + 1;
  writeJsonAtomic(USAGE_FILE, usage);
  return usage.chats[chatId];
}

// Sama seperti reply(), tetapi mengembalikan alasan ketika tidak membalas agar
// handler bisa mencatat sukses/gagal ke statistik.
async function replyWithMeta(chatId, text) {
  if (!shouldReply(chatId)) return { text: '', ok: false, reason: 'disabled' };
  if (inFlight.has(chatId)) return { text: '', ok: false, reason: 'busy' };
  if (Date.now() - (lastReplyAt.get(chatId) || 0) < COOLDOWN_MS) {
    return { text: '', ok: false, reason: 'cooldown' };
  }

  const config = readRaw();
  if (config.dailyLimit > 0 && usageFor(chatId) >= config.dailyLimit) {
    return { text: '', ok: false, reason: 'limit' };
  }

  inFlight.add(chatId);
  try {
    const answer = await generate(text, { history: historyFor(chatId) });
    lastReplyAt.set(chatId, Date.now());
    incrementUsage(chatId);
    histories.set(
      chatId,
      [...historyFor(chatId), { role: 'user', content: clean(text, 4000) }, { role: 'assistant', content: answer }]
        .slice(-MAX_HISTORY)
    );
    return { text: answer, ok: true, reason: '' };
  } catch (err) {
    console.error('Balas AI gagal:', err.message);
    return { text: '', ok: false, reason: 'error' };
  } finally {
    inFlight.delete(chatId);
  }
}

// Balasan untuk pesan masuk; riwayat singkat per chat membuat percakapan nyambung.
async function reply(chatId, text) {
  const hasil = await replyWithMeta(chatId, text);
  return hasil.text;
}

module.exports = {
  FILE,
  USAGE_FILE,
  DEFAULT_PROMPT,
  readRaw,
  readForUi,
  update,
  shouldReply,
  generate,
  reply,
  replyWithMeta,
  usageFor,
};
