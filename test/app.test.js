const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const ROOT = path.join(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env');
const DATA_DIR = path.join(ROOT, 'data');

const snapshot = {
  envExisted: false,
  envContent: '',
  processEnv: { ...process.env },
  dataFiles: new Map(),
};

function takeSnapshot() {
  snapshot.envExisted = fs.existsSync(ENV_PATH);
  snapshot.envContent = snapshot.envExisted ? fs.readFileSync(ENV_PATH, 'utf8') : '';
  snapshot.dataFiles.clear();
  for (const name of fs.readdirSync(DATA_DIR)) {
    const full = path.join(DATA_DIR, name);
    if (fs.statSync(full).isFile()) snapshot.dataFiles.set(full, fs.readFileSync(full, 'utf8'));
  }
}

function restoreSnapshot() {
  if (snapshot.envExisted) {
    fs.writeFileSync(ENV_PATH, snapshot.envContent, 'utf8');
  } else if (fs.existsSync(ENV_PATH)) {
    fs.unlinkSync(ENV_PATH);
  }
  for (const name of fs.readdirSync(DATA_DIR)) {
    const full = path.join(DATA_DIR, name);
    if (fs.statSync(full).isFile() && !snapshot.dataFiles.has(full)) fs.unlinkSync(full);
  }
  for (const [full, content] of snapshot.dataFiles.entries()) {
    fs.writeFileSync(full, content, 'utf8');
  }
  for (const [key, value] of Object.entries(snapshot.processEnv)) {
    if (process.env[key] !== value) process.env[key] = value;
  }
  for (const key of Object.keys(process.env)) {
    if (!Object.hasOwn(snapshot.processEnv, key)) delete process.env[key];
  }
}

// `src/client.js` membutuhkan Chrome dan mendaftarkan timer + hook `process.on('exit')`
// yang menulis statistik. Di dalam test itu bisa menimpa data pengguna setelah
// snapshot dipulihkan, jadi modul client selalu diganti stub (kunci cache harus
// memakai require.resolve agar sama dengan nama yang dipakai Node).
const CLIENT_PATH = require.resolve('../src/client');

test.before(() => {
  const stub = {
    id: CLIENT_PATH,
    filename: CLIENT_PATH,
    loaded: true,
    exports: {
      async sendMessage() { return null; },
      async getContactById() { return null; },
      async getContactLidAndPhone() { return []; },
    },
  };
  require.cache[CLIENT_PATH] = stub;
  // Lapisan kedua: test tidak boleh pernah menulis statistik ke data pengguna.
  const statsService = require('../src/services/stats');
  statsService.flush = () => {};
  takeSnapshot();
  // Pin murni untuk pengujian, terlepas dari PIN asli pengguna.
  const lines = snapshot.envContent.split(/\r?\n/).filter((line) => !/^UI_PIN\s*=/.test(line));
  lines.push('UI_PIN=');
  fs.writeFileSync(ENV_PATH, lines.join('\n'));
  delete process.env.UI_PIN;
});

test.after(() => {
  restoreSnapshot();
});

test('broadcasts: WIB timezone untuk once & midnight h23', () => {
  const broadcasts = require('../src/services/broadcasts');

  const midnightWib = broadcasts.jakarta(new Date('2026-11-29T17:00:00Z'));
  assert.deepEqual(midnightWib, { date: '2026-11-30', time: '00:00' });

  const ts = broadcasts.parseWibOnce('2026-12-01T08:00');
  assert.equal(new Date(ts).toISOString(), '2026-12-01T01:00:00.000Z');

  assert.equal(Number.isNaN(broadcasts.parseWibOnce('2026-02-30T08:00')), true);
  assert.match(
    broadcasts.validate({ name: 'Test', message: 'Halo', type: 'once', value: '2026-02-30T08:00' }).error,
    /tidak valid/i
  );

  // Lifecycle findDue -> markFailed -> markRan
  broadcasts.writeAll([
    {
      id: 'bc-test-1',
      name: 'Sekali',
      message: 'Halo semua',
      chatId: 'all',
      type: 'once',
      value: '2020-01-01T08:00',
      enabled: true,
      sent: false,
      lastRun: null,
      lastRunDate: null,
    },
  ]);

  assert.equal(broadcasts.findDue(new Set()).length, 1);
  broadcasts.markFailed('bc-test-1');
  // Dalam cooldown 3 menit setelah gagal, tidak langsung dikirim ulang dan belum ditandai sent
  assert.equal(broadcasts.findDue(new Set()).length, 0);
  assert.equal(broadcasts.readAll()[0].sent, false);

  broadcasts.markRan('bc-test-1');
  const updated = broadcasts.readAll()[0];
  assert.equal(updated.sent, true);
  assert.equal(updated.enabled, false);
  assert.ok(updated.lastRun);
});

test('media: auto-reply & broadcast mendukung gambar dan teks opsional', async () => {
  const media = require('../src/services/media');
  const autoReply = require('../src/services/autoReply');
  const groupContent = require('../src/services/groupContent');
  const broadcasts = require('../src/services/broadcasts');

  // Nama file dibatasi ke nama polos agar tidak bisa keluar dari data/media.
  assert.equal(media.normalizeName('../etc/passwd'), '');
  assert.equal(media.normalizeName('foto promosi.jpg'), '');
  assert.equal(media.normalizeName('foto.jpg'), 'foto.jpg');

  // Broadcast boleh tanpa teks asal ada gambar.
  const tanpaTeks = broadcasts.validate({
    name: 'Promo gambar', message: '', image: 'bc-test.jpg', type: 'daily', value: '08:00', chatId: 'all',
  });
  assert.equal(tanpaTeks.error, undefined);
  assert.equal(tanpaTeks.value.image, 'bc-test.jpg');
  assert.match(
    broadcasts.validate({ name: 'Kosong', message: '', type: 'daily', value: '08:00', chatId: 'all' }).error,
    /gambar/i
  );

  // Auto-reply gambar saja mengembalikan { text: '', image }.
  autoReply.writeAutoRaw([{
    id: 'test-gambar',
    keyword: 'foto',
    match: 'contains',
    scope: 'all',
    targets: [],
    reply: '',
    image: 'ar-test.jpg',
    enabled: true,
  }]);
  assert.deepEqual(
    await autoReply.findReplyFull('kirim foto dong', { from: '628111@c.us' }),
    { text: '', image: 'ar-test.jpg' }
  );
  assert.equal(await autoReply.findReply('kirim foto dong', { from: '628111@c.us' }), '');

  // Auto-reply per grup menyimpan gambar dan tetap menerima balasan kosong.
  const autoGrup = groupContent.sanitizeAuto([
    { keyword: 'foto', reply: '', image: 'ga-test.png', match: 'contains', enabled: true },
  ], '123@g.us');
  assert.equal(autoGrup.length, 1);
  assert.equal(autoGrup[0].image, 'ga-test.png');
  assert.deepEqual(autoGrup[0].targets, ['123@g.us']);
});

test('aiReply: konfigurasi, API key tersembunyi, dan balasan via API kompatibel-OpenAI', async () => {
  const aiReply = require('../src/services/aiReply');

  // Jangan bergantung pada konfigurasi AI pengguna di perangkat: simpan,
  // mulai dari kondisi kosong, lalu pulihkan lagi setelah test.
  const aiFile = aiReply.FILE;
  const originalAi = fs.existsSync(aiFile) ? fs.readFileSync(aiFile, 'utf8') : null;
  fs.rmSync(aiFile, { force: true });

  assert.equal(aiReply.readRaw().enabled, false);
  assert.match(
    aiReply.update({ enabled: true, baseUrl: 'https://api.contoh.test/v1', model: 'm' }).error,
    /API key/i
  );
  assert.match(aiReply.update({ baseUrl: 'ftp://salah' }).error, /Base URL/i);

  const saved = aiReply.update({
    enabled: true,
    scope: 'private',
    baseUrl: 'https://api.contoh.test/v1/',
    model: 'model-uji',
    systemPrompt: 'Jawab singkat.',
    apiKey: 'rahasia-uji',
  });
  assert.ok(saved.value);

  const ui = aiReply.readForUi();
  assert.equal(ui.hasApiKey, true);
  assert.equal(Object.hasOwn(ui, 'apiKey'), false);
  assert.equal(ui.baseUrl, 'https://api.contoh.test/v1');

  assert.equal(aiReply.shouldReply('628111@c.us'), true);
  assert.equal(aiReply.shouldReply('120363407099445921@g.us'), false);

  const originalFetch = global.fetch;
  let requested = null;
  global.fetch = async (url, opts) => {
    requested = { url: String(url), body: JSON.parse(opts.body), auth: opts.headers.Authorization };
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ choices: [{ message: { content: 'Hai juga!' } }] }),
    };
  };
  try {
    assert.equal(await aiReply.reply('628111@c.us', 'Halo'), 'Hai juga!');
    assert.equal(requested.url, 'https://api.contoh.test/v1/chat/completions');
    assert.equal(requested.auth, 'Bearer rahasia-uji');
    assert.equal(requested.body.model, 'model-uji');
    assert.equal(requested.body.messages[0].role, 'system');
    assert.equal(requested.body.messages.at(-1).content, 'Halo');

    // Cooldown mencegah dua balasan beruntun di chat yang sama.
    assert.equal(await aiReply.reply('628111@c.us', 'Lagi'), '');
  } finally {
    global.fetch = originalFetch;
    if (originalAi === null) fs.rmSync(aiFile, { force: true });
    else fs.writeFileSync(aiFile, originalAi, 'utf8');
  }
});

test('stats: totalSenders, today, dan senderNames akurat untuk lebih dari 8 pengirim', () => {
  const stats = require('../src/services/stats');
  const chats = { '123@g.us': {}, '628111@c.us': {} };
  for (let i = 1; i <= 12; i++) {
    chats['123@g.us'][`6281000${i}@c.us`] = i;
  }
  stats.replace({
    chats,
    days: { '2026-11-29': 78 },
    names: { '628100012@c.us': 'Ahmad' },
    total: 78,
  }, true);

  const summary = stats.summary();
  assert.equal(summary.total, 78);
  // Chat privat tidak boleh ikut dihitung sebagai grup aktif.
  assert.equal(summary.groups, 1);
  assert.equal(summary.totalSenders, 12);
  assert.equal(summary.senders.length, 8);
  assert.equal(summary.senderNames['628100012@c.us'], 'Ahmad');
  assert.equal(typeof summary.today, 'number');
});

test('messageHandler & autoReply: filter, prototype safety, prefix dinamis, dan emoji UTF-8', async () => {
  process.env.BOT_PREFIX = '!';
  process.env.GROUP_ONLY = 'false';
  process.env.ALLOWED_GROUPS = '';
  delete require.cache[require.resolve('../src/config')];
  delete require.cache[require.resolve('../src/services/effective')];
  delete require.cache[require.resolve('../src/handlers/messageHandler')];

  const autoReply = require('../src/services/autoReply');
  const groupSettings = require('../src/services/groupSettings');
  const handler = require('../src/handlers/messageHandler');

  // Jangan bergantung pada data auto-reply pengguna di perangkat.
  autoReply.writeAutoRaw([{
    id: 'test-halo',
    keyword: 'halo',
    match: 'starts',
    scope: 'all',
    targets: [],
    reply: 'Halo! 👋 Ketik *{prefix}help* untuk melihat perintah.',
    enabled: true,
  }]);

  groupSettings.writeAll({
    '999@g.us': { prefix: '.', rules: 'Aturan khusus', tagallAdminOnly: false },
  });

  const replies = [];
  const makeMsg = (overrides = {}) => ({
    from: '999@g.us',
    author: '628111@c.us',
    body: '',
    fromMe: false,
    async reply(text) {
      replies.push(text);
    },
    async getContact() {
      return { pushname: 'Budi', number: '628111' };
    },
    ...overrides,
  });

  // Abaikan newsletter / status / diri sendiri
  await handler(makeMsg({ from: '12345@newsletter', body: '.ping' }));
  await handler(makeMsg({ from: 'status@broadcast', body: '.ping' }));
  await handler(makeMsg({ fromMe: true, body: '.ping' }));
  assert.equal(replies.length, 0);

  // Abaikan prefix kosong atau tanda baca acak
  await handler(makeMsg({ body: '.' }));
  await handler(makeMsg({ body: '..' }));
  await handler(makeMsg({ body: '...' }));
  assert.equal(replies.length, 0);

  // Aman terhadap properti Object.prototype
  await handler(makeMsg({ body: '.constructor' }));
  assert.equal(replies.length, 1);
  assert.match(replies[0], /tidak dikenal/i);

  // Auto-reply bebas mojibake dan pakai prefix grup
  replies.length = 0;
  await handler(makeMsg({ body: 'halo admin' }));
  assert.equal(replies.length, 1);
  assert.match(replies[0], /👋/);
  assert.match(replies[0], /\*\.help\*/);
  assert.equal(replies[0].includes('≡ƒ'), false);

  // Perintah bawaan sudah dihapus: .menu dan .echo tidak lagi dikenali,
  // tetapi pesan tetap dijawab "tidak dikenal" (bukan diabaikan diam-diam).
  replies.length = 0;
  await handler(makeMsg({ body: '.menu' }));
  await handler(makeMsg({ body: '.echo' }));
  assert.equal(replies.length, 2);
  assert.match(replies[0], /tidak dikenal/i);
  assert.match(replies[1], /tidak dikenal/i);

  assert.ok(autoReply);
});

test('autoReply: pembatasan target per aturan (pribadi, grup tertentu, semua grup)', async () => {
  const autoReply = require('../src/services/autoReply');
  autoReply.writeAutoRaw([
    {
      id: 'rule-multi',
      keyword: 'promo',
      match: 'contains',
      scope: 'selected',
      targets: ['private', 'g1@g.us', 'gB@g.us'],
      reply: 'Balasan multi target',
      enabled: true,
    },
    {
      id: 'rule-group-a',
      keyword: 'khusus',
      match: 'exact',
      scope: 'selected',
      targets: ['gA@g.us'],
      reply: 'Hanya Group A',
      enabled: true,
    },
    {
      id: 'rule-same-kw-private',
      keyword: 'khusus',
      match: 'exact',
      scope: 'private',
      targets: [],
      reply: 'Khusus Pribadi',
      enabled: true,
    },
  ]);

  // Rule multi-target: pribadi, g1, gB dibalas; gC & gD diabaikan
  assert.equal(await autoReply.findReply('info promo', { from: '628111@c.us' }), 'Balasan multi target');
  assert.equal(await autoReply.findReply('info promo', { from: 'g1@g.us' }), 'Balasan multi target');
  assert.equal(await autoReply.findReply('info promo', { from: 'gB@g.us' }), 'Balasan multi target');
  assert.equal(await autoReply.findReply('info promo', { from: 'gC@g.us' }), null);
  assert.equal(await autoReply.findReply('info promo', { from: 'gD@g.us' }), null);

  // Rule khusus Group A vs Pribadi dengan kata kunci sama; Group lain tidak merespons
  assert.equal(await autoReply.findReply('khusus', { from: 'gA@g.us' }), 'Hanya Group A');
  assert.equal(await autoReply.findReply('khusus', { from: '628111@c.us' }), 'Khusus Pribadi');
  assert.equal(await autoReply.findReply('khusus', { from: 'gB@g.us' }), null);
});

test('help: daftar perintah mengikuti auto-reply dan cakupan chat', async () => {
  process.env.BOT_PREFIX = '!';
  process.env.GROUP_ONLY = 'false';
  process.env.ALLOWED_GROUPS = '';
  for (const p of [
    '../src/config',
    '../src/services/effective',
    '../src/services/groupAccess',
    '../src/handlers/messageHandler',
  ]) {
    delete require.cache[require.resolve(p)];
  }

  const autoReply = require('../src/services/autoReply');
  const groupContent = require('../src/services/groupContent');
  const groupSettings = require('../src/services/groupSettings');

  autoReply.writeAutoRaw([
    {
      id: 'help-payment',
      keyword: 'payment',
      match: 'contains',
      scope: 'selected',
      targets: ['910001@g.us'],
      reply: 'Pembayaran grup A',
      enabled: true,
    },
    { id: 'help-promo', keyword: 'promo', match: 'contains', scope: 'private', reply: 'Promo pribadi', enabled: true },
    { id: 'help-umum', keyword: 'umum', match: 'contains', scope: 'groups', reply: 'Semua grup', enabled: true },
    { id: 'help-off', keyword: 'nonaktif', match: 'contains', scope: 'all', reply: 'Tidak tampil', enabled: false },
  ]);
  groupSettings.writeAll({
    '910001@g.us': { prefix: '!', enabled: true },
    '910002@g.us': { prefix: '!', enabled: true },
  });
  groupContent.writeCommands('910001@g.us', [
    { name: 'infogroup', description: 'Info khusus A', reply: 'A', enabled: true },
  ]);
  groupContent.writeCommands('910002@g.us', [
    { name: 'infogroup', description: 'Info khusus B', reply: 'B', enabled: true },
  ]);
  groupContent.writeAuto('910001@g.us', [
    { keyword: 'fitur-a', match: 'contains', reply: 'Auto A', enabled: true },
  ]);
  groupContent.writeAuto('910002@g.us', [
    { keyword: 'fitur-b', match: 'contains', reply: 'Auto B', enabled: true },
  ]);

  const commandScopes = require('../src/services/commandScopes');
  const customCommands = require('../src/commands/custom');
  const { builtIns } = require('../src/commands');

  // builtIns kosong: semua perintah dari dashboard. setScope tetap dipanggil
  // untuk memastikan perintah kustom memakai scope-nya sendiri.
  customCommands.writeCustomRaw([
    { name: 'infopriv', description: 'Info pribadi', reply: 'P', enabled: true, scope: 'private' },
    { name: 'infogrup', description: 'Info grup', reply: 'G', enabled: true, scope: 'group' },
  ]);
  commandScopes.setScope('infopriv', 'private', builtIns);
  commandScopes.setScope('infogrup', 'group', builtIns);

  // Uji daftarPerintah() & daftarAutoReply() langsung (unit), karena !help
  // bukan perintah bawaan lagi.
  const helpModule = require('../src/commands/help');
  const daftar = helpModule.daftarPerintahUji || helpModule.__test?.daftarPerintah;
  const daftarAuto = helpModule.daftarAutoReplyUji || helpModule.__test?.daftarAutoReply;
  const makeMsg = (from) => ({ from, author: '628111@c.us', body: '', fromMe: false, async reply() {}, async getContact() { return { pushname: 'Budi' }; } });

  // Grup A: perintah grup + kustom global + auto-reply grup A.
  let hasil = daftar(makeMsg('910001@g.us'));
  assert.match(hasil.kustom.map((c) => c.nama).join(','), /infogroup/);
  assert.doesNotMatch(hasil.kustom.map((c) => c.nama).join(','), /infopriv/);
  let auto = daftarAuto(makeMsg('910001@g.us'));
  assert.equal(auto.some((a) => a.keyword === 'payment'), true);
  assert.equal(auto.some((a) => a.keyword === 'fitur-a'), true);
  assert.equal(auto.some((a) => a.keyword === 'promo'), false);
  assert.equal(auto.some((a) => a.keyword === 'nonaktif'), false);

  // Grup B: kustom global + auto-reply grup B, tanpa milik grup A.
  hasil = daftar(makeMsg('910002@g.us'));
  assert.match(hasil.kustom.map((c) => c.nama).join(','), /infogroup/);
  auto = daftarAuto(makeMsg('910002@g.us'));
  assert.equal(auto.some((a) => a.keyword === 'fitur-b'), true);
  assert.equal(auto.some((a) => a.keyword === 'payment'), false);
  assert.equal(auto.some((a) => a.keyword === 'fitur-a'), false);

  // Chat pribadi: hanya scope pribadi, tanpa perintah/auto-reply grup.
  hasil = daftar(makeMsg('628111@c.us'));
  assert.match(hasil.kustom.map((c) => c.nama).join(','), /infopriv/);
  assert.doesNotMatch(hasil.kustom.map((c) => c.nama).join(','), /infogroup/);
  auto = daftarAuto(makeMsg('628111@c.us'));
  assert.equal(auto.some((a) => a.keyword === 'promo'), true);
  assert.equal(auto.some((a) => a.keyword === 'umum'), false);
  assert.equal(auto.some((a) => a.keyword === 'payment'), false);

  // Cakupan lewat commandScopes: infopriv pribadi, infogrup grup.
  assert.equal(commandScopes.allowedIn('infopriv', false), true);
  assert.equal(commandScopes.allowedIn('infopriv', true), false);
  assert.equal(commandScopes.allowedIn('infogrup', true), true);
  assert.equal(commandScopes.allowedIn('infogrup', false), false);

  // Perintah bawaan sudah dihapus — builtIns kosong.
  assert.equal(Object.keys(builtIns).length, 0);

  // Kembalikan kondisi agar test berikutnya memakai perilaku bawaan.
  customCommands.writeCustomRaw([]);
  fs.rmSync(commandScopes.FILE, { force: true });

  // Tambah/ubah/hapus auto-reply langsung tercermin di daftar berikutnya.
  const rules = autoReply.readAutoRaw();
  rules[0].keyword = 'bayar';
  autoReply.writeAutoRaw(rules);
  auto = daftarAuto(makeMsg('910001@g.us'));
  assert.equal(auto.some((a) => a.keyword === 'bayar'), true);
  assert.equal(auto.some((a) => a.keyword === 'payment'), false);

  autoReply.writeAutoRaw(rules.filter((item) => item.keyword !== 'bayar'));
  auto = daftarAuto(makeMsg('910001@g.us'));
  assert.equal(auto.some((a) => a.keyword === 'bayar'), false);
  assert.equal(autoReply.readAutoRaw().length, 3);

  process.env.BOT_PREFIX = snapshot.processEnv.BOT_PREFIX ?? '';
  process.env.GROUP_ONLY = snapshot.processEnv.GROUP_ONLY ?? '';
  process.env.ALLOWED_GROUPS = snapshot.processEnv.ALLOWED_GROUPS ?? '';
});

test('tagall: mendukung @lid, superadmin, dan OWNER_NUMBER', async () => {
  const clientPath = require.resolve('../src/client');
  const sentMessages = [];
  require.cache[clientPath] = {
    id: clientPath,
    filename: clientPath,
    loaded: true,
    exports: {
      async sendMessage(to, text, opts) {
        sentMessages.push({ to, text, opts });
      },
      async getContactLidAndPhone(ids) {
        if (ids[0] === '77777@lid') {
          return [{ lid: '77777@lid', pn: '628999999@c.us' }];
        }
        return [];
      },
      async getContactById(id) {
        return { pushname: 'User', number: id.split('@')[0] };
      },
    },
  };

  delete require.cache[require.resolve('../src/config')];
  delete require.cache[require.resolve('../src/services/contact')];
  delete require.cache[require.resolve('../src/commands/tagall')];
  process.env.OWNER_NUMBER = '628777888999';

  const groupSettings = require('../src/services/groupSettings');
  groupSettings.writeAll({
    'grp1@g.us': { prefix: '!', rules: '', tagallAdminOnly: true },
  });
  const tagall = require('../src/commands/tagall');

  const replies = [];
  const chatMock = {
    participants: [
      { id: { _serialized: '628999999@c.us', server: 'c.us', user: '628999999' }, isAdmin: true },
      { id: { _serialized: '628111111@c.us', server: 'c.us', user: '628111111' }, isAdmin: false },
    ],
  };

  // Admin yang kirim dengan @lid tetap dikenali sebagai admin
  await tagall.execute({
    from: 'grp1@g.us',
    author: '77777@lid',
    async getChat() { return chatMock; },
    async getContact() { return { id: { _serialized: '77777@lid' }, number: '' }; },
    async reply(t) { replies.push(t); },
  }, ['Halo', 'semua']);
  assert.equal(sentMessages.length, 1);

  // Member biasa ditolak dengan prefix yang sesuai
  await tagall.execute({
    from: 'grp1@g.us',
    author: '628111111@c.us',
    async getChat() { return chatMock; },
    async getContact() { return { id: { _serialized: '628111111@c.us' }, number: '628111111' }; },
    async reply(t) { replies.push(t); },
  }, []);
  assert.equal(replies.length, 1);
  assert.match(replies[0], /hanya bisa dipakai oleh admin/);

  // OWNER_NUMBER diizinkan walau bukan admin di participants
  await tagall.execute({
    from: 'grp1@g.us',
    author: '99999@lid',
    async getChat() { return chatMock; },
    async getContact() { return { id: { _serialized: '99999@lid' }, number: '628777888999' }; },
    async reply(t) { replies.push(t); },
  }, ['Pengumuman']);
  assert.equal(sentMessages.length, 2);

  delete require.cache[clientPath];
  process.env.OWNER_NUMBER = snapshot.processEnv.OWNER_NUMBER ?? '';
  process.env.ALLOWED_GROUPS = snapshot.processEnv.ALLOWED_GROUPS ?? '';
  process.env.GROUP_ONLY = snapshot.processEnv.GROUP_ONLY ?? '';
  process.env.BOT_PREFIX = snapshot.processEnv.BOT_PREFIX ?? '';
});

test('welcome: sambutan member baru dengan mention, dedup, dan override grup', async () => {
  const clientPath = require.resolve('../src/client');
  const sent = [];
  require.cache[clientPath] = {
    id: clientPath,
    filename: clientPath,
    loaded: true,
    exports: {
      async getContactById(id) {
        return { pushname: `Nama ${String(id).split('@')[0]}` };
      },
      async getChatById() {
        return { name: 'Grup Test', participants: [{}, {}, {}] };
      },
      async sendMessage(to, text, opts) {
        sent.push({ to, text, opts });
      },
      async getContactLidAndPhone(ids) {
        if (ids.includes('77777@lid')) {
          return [{ lid: '77777@lid', pn: '628999999@c.us' }];
        }
        return [];
      },
    },
  };

  for (const p of ['../src/config', '../src/services/contact', '../src/services/effective', '../src/services/groupAccess', '../src/services/welcome']) {
    delete require.cache[require.resolve(p)];
  }
  process.env.ALLOWED_GROUPS = '';

  const settings = require('../src/services/settings');
  const groupSettings = require('../src/services/groupSettings');
  settings.writeSettings({
    rules: 'Aturan global',
    tagallAdminOnly: false,
    welcomeEnabled: true,
    welcomeMessage: 'Halo {mention} ({sender}) di {group}. Anggota: {count}. {rules}',
  });
  groupSettings.writeAll({
    'welcome@g.us': { welcomeEnabled: true },
    'off@g.us': { welcomeEnabled: false },
  });

  const welcome = require('../src/services/welcome');
  const client = require('../src/client');
  const notif = (chatId, recipientIds, timestamp = 1) => ({
    chatId,
    recipientIds,
    timestamp,
    async getChat() {
      return { name: 'Grup Test', participants: [{}, {}, {}] };
    },
  });

  // ID duplikat/invalid dibersihkan, member baru di-mention
  assert.equal(
    await welcome.handleGroupJoin(notif('welcome@g.us', ['628111@c.us', '628111@c.us', 'invalid']), client),
    true
  );
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'welcome@g.us');
  assert.deepEqual(sent[0].opts.mentions, ['628111@c.us']);
  assert.match(sent[0].text, /Halo @628111 \(Nama 628111\) di Grup Test/);
  assert.match(sent[0].text, /Anggota: 3\. Aturan global/);

  // Notifikasi kembar tidak mengirim ulang
  assert.equal(await welcome.handleGroupJoin(notif('welcome@g.us', ['628111@c.us']), client), false);
  assert.equal(sent.length, 1);

  // Override grup bisa mematikan sambutan
  assert.equal(await welcome.handleGroupJoin(notif('off@g.us', ['628222@c.us']), client), false);
  assert.equal(sent.length, 1);

  // Pesan khusus grup mengalahkan pesan global
  groupSettings.update('welcome@g.us', { welcomeMessage: 'Khusus {sender} di {group}' });
  assert.equal(
    await welcome.handleGroupJoin(notif('welcome@g.us', ['628333@c.us'], 2), client),
    true
  );
  assert.match(sent[1].text, /Khusus Nama 628333 di Grup Test/);

  // @lid diterjemahkan ke nomor telepon agar mention memakai @nomor
  groupSettings.update('welcome@g.us', {
    welcomeEnabled: true,
    welcomeMessage: 'Halo {mention} ({phone}) di {group}',
  });
  assert.equal(
    await welcome.handleGroupJoin(notif('welcome@g.us', ['77777@lid'], 3), client),
    true
  );
  assert.match(sent[2].text, /Halo @628999999 \(628999999\) di Grup Test/);
  assert.deepEqual(sent[2].opts.mentions, ['628999999@c.us']);

  // @lid yang tidak bisa dipetakan tetap memakai JID @lid asli, bukan @c.us karangan.
  assert.equal(
    await welcome.handleGroupJoin(notif('welcome@g.us', ['88888@lid'], 4), client),
    true
  );
  assert.match(sent[3].text, /Halo @88888 \(88888\) di Grup Test/);
  assert.deepEqual(sent[3].opts.mentions, ['88888@lid']);

  delete require.cache[clientPath];
  process.env.ALLOWED_GROUPS = snapshot.processEnv.ALLOWED_GROUPS ?? '';
});

test('welcome: kirim ulang setelah gagal (dedup hanya setelah terkirim)', async () => {
  const clientPath = require.resolve('../src/client');
  const sent = [];
  let gagalSekali = true;
  require.cache[clientPath] = {
    id: clientPath,
    filename: clientPath,
    loaded: true,
    exports: {
      async getContactById(id) {
        return { pushname: `Nama ${String(id).split('@')[0]}` };
      },
      async getChatById() {
        return { name: 'Grup Retry', participants: [{}, {}] };
      },
      async getContactLidAndPhone() {
        return [];
      },
      async sendMessage(to, text, opts) {
        if (gagalSekali) {
          gagalSekali = false;
          throw new Error('jaringan putus');
        }
        sent.push({ to, text, opts });
      },
    },
  };
  for (const p of [
    '../src/config',
    '../src/services/contact',
    '../src/services/effective',
    '../src/services/groupAccess',
    '../src/services/welcome',
  ]) {
    delete require.cache[require.resolve(p)];
  }
  process.env.ALLOWED_GROUPS = '';

  const settings = require('../src/services/settings');
  const groupSettings = require('../src/services/groupSettings');
  settings.writeSettings({ welcomeEnabled: true, welcomeMessage: 'Halo {mention}' });
  groupSettings.writeAll({ 'retry@g.us': { welcomeEnabled: true } });

  const welcome = require('../src/services/welcome');
  const client = require('../src/client');
  const notif = () => ({
    chatId: 'retry@g.us',
    recipientIds: ['628555@c.us'],
    timestamp: 1,
    async getChat() {
      return { name: 'Grup Retry', participants: [{}, {}] };
    },
  });

  // Pengiriman pertama gagal: tidak boleh langsung dianggap terkirim.
  await assert.rejects(
    () => welcome.handleGroupJoin(notif(), client),
    /jaringan putus/
  );
  assert.equal(sent.length, 0);

  // Percobaan berikutnya tetap dikirim (dulu terblokir dedup 10 menit).
  assert.equal(await welcome.handleGroupJoin(notif(), client), true);
  assert.equal(sent.length, 1);

  // Setelah sukses, notifikasi kembar baru diabaikan.
  assert.equal(await welcome.handleGroupJoin(notif(), client), false);
  assert.equal(sent.length, 1);

  welcome.resetDedup();
  groupSettings.writeAll({});
  settings.writeSettings({ ...settings.DEFAULTS });
});

test('group: perintah & auto-reply per grup, toggle izin, dan backup/restore', async () => {
  process.env.BOT_PREFIX = '!';
  process.env.GROUP_ONLY = 'false';
  process.env.ALLOWED_GROUPS = '';
  for (const p of ['../src/config', '../src/services/groupAccess', '../src/handlers/messageHandler']) {
    delete require.cache[require.resolve(p)];
  }

  const autoReply = require('../src/services/autoReply');
  const groupContent = require('../src/services/groupContent');
  const groupAccess = require('../src/services/groupAccess');
  const groupSettings = require('../src/services/groupSettings');
  autoReply.writeAutoRaw([]);
  groupSettings.writeAll({
    '900001@g.us': { prefix: '!', enabled: true },
    '900002@g.us': { prefix: '!', enabled: true },
  });
  groupContent.writeCommands('900001@g.us', [
    { name: 'info', description: 'Info A', reply: 'Info khusus A', enabled: true },
  ]);
  groupContent.writeCommands('900002@g.us', [
    { name: 'info', description: 'Info B', reply: 'Info khusus B', enabled: true },
  ]);
  groupContent.writeAuto('900001@g.us', [
    { keyword: 'promo', match: 'contains', reply: 'Promo khusus A', enabled: true },
  ]);
  groupContent.writeAuto('900002@g.us', [
    { keyword: 'promo', match: 'contains', reply: 'Promo khusus B', enabled: true },
  ]);

  assert.equal(groupAccess.isAllowed('900001@g.us'), true);
  assert.equal(groupAccess.isAllowed('900002@g.us'), true);
  assert.equal(groupAccess.isAllowed('628111@c.us'), false);

  const handler = require('../src/handlers/messageHandler');
  const replies = [];
  const makeMsg = (from, body) => ({
    from,
    author: '628111@c.us',
    body,
    fromMe: false,
    async reply(text) { replies.push(text); },
    async getContact() { return { pushname: 'Budi' }; },
  });

  await handler(makeMsg('900001@g.us', '!info'));
  await handler(makeMsg('900002@g.us', '!info'));
  assert.deepEqual(replies, ['Info khusus A', 'Info khusus B']);

  // Toggle izin grup langsung mengabaikan pesan (termasuk auto-reply).
  groupSettings.update('900002@g.us', { enabled: false });
  assert.equal(groupAccess.isAllowed('900002@g.us'), false);
  // Broadcast "all" harus memakai filter izin yang sama dengan pesan masuk.
  assert.deepEqual(
    groupAccess.filterAllowedGroups([
      { isGroup: true, id: { _serialized: '900001@g.us' } },
      { isGroup: true, id: { _serialized: '900002@g.us' } },
      { isGroup: false, id: { _serialized: '628111@c.us' } },
    ]),
    ['900001@g.us']
  );
  replies.length = 0;
  await handler(makeMsg('900001@g.us', 'ada promo'));
  await handler(makeMsg('900002@g.us', 'ada promo'));
  assert.deepEqual(replies, ['Promo khusus A']);

  // Backup/restore menyertakan konten per grup tanpa mencampurkan grup lain.
  assert.deepEqual(groupContent.readCommands('900001@g.us')[0].reply, 'Info khusus A');
  assert.deepEqual(groupContent.readAuto('900002@g.us')[0].reply, 'Promo khusus B');

  process.env.BOT_PREFIX = snapshot.processEnv.BOT_PREFIX ?? '';
  process.env.GROUP_ONLY = snapshot.processEnv.GROUP_ONLY ?? '';
  process.env.ALLOWED_GROUPS = snapshot.processEnv.ALLOWED_GROUPS ?? '';
});

test('groupContent.sanitizeAuto: ID auto-reply grup unik untuk item tanpa ID / ID duplikat', () => {
  const groupContent = require('../src/services/groupContent');
  const GROUP = '900003@g.us';

  const items = [
    { keyword: 'satu', match: 'contains', reply: 'Balasan satu', enabled: true },
    { keyword: 'dua', match: 'contains', reply: 'Balasan dua', enabled: true },
    { keyword: 'tiga', match: 'contains', reply: 'Balasan tiga', enabled: true },
  ];

  const hasilSanitasi = groupContent.sanitizeAuto(items, GROUP);
  const ids = hasilSanitasi.map((item) => item.id);
  assert.equal(ids.length, 3);
  assert.equal(new Set(ids).size, 3, 'setiap auto-reply grup harus punya ID unik');
  for (const id of ids) assert.match(id, /^ga-\d+-[0-9a-f]{8}$/);

  // Roundtrip lewat file: ID tersimpan unik dan operasi per ID hanya kena 1 item,
  // persis seperti PATCH/DELETE /api/groups/:id/autoreplies/:autoId.
  groupContent.writeAuto(GROUP, items);
  const tersimpan = groupContent.readAuto(GROUP);
  assert.equal(new Set(tersimpan.map((item) => item.id)).size, 3);

  const target = tersimpan[1].id;
  groupContent.writeAuto(GROUP, tersimpan.map((item) => (
    item.id === target ? { ...item, enabled: false } : item
  )));
  const setelahToggle = groupContent.readAuto(GROUP);
  assert.deepEqual(setelahToggle.map((item) => item.enabled), [true, false, true]);
  assert.deepEqual(setelahToggle.map((item) => item.keyword), ['satu', 'dua', 'tiga']);

  groupContent.writeAuto(GROUP, setelahToggle.filter((item) => item.id !== target));
  assert.deepEqual(groupContent.readAuto(GROUP).map((item) => item.keyword), ['satu', 'tiga']);

  // ID yang sudah ada dipertahankan; ID duplikat dari backup lama diperbaiki.
  const dariBackup = groupContent.sanitizeAuto([
    { id: 'ga-lama-1', keyword: 'x', reply: 'X' },
    { id: 'ga-lama-2', keyword: 'y', reply: 'Y' },
    { id: 'ga-lama-2', keyword: 'z', reply: 'Z' },
  ], GROUP);
  assert.equal(dariBackup[0].id, 'ga-lama-1');
  assert.equal(dariBackup[1].id, 'ga-lama-2');
  assert.notEqual(dariBackup[2].id, 'ga-lama-2');
  assert.equal(new Set(dariBackup.map((item) => item.id)).size, 3);

  // Bersihkan data uji dari file.
  const semua = groupContent.readMap(groupContent.AUTO_FILE);
  delete semua[GROUP];
  groupContent.writeMap(groupContent.AUTO_FILE, semua);
});

test('server API: config GROUP_ONLY, izin grup per toggle, UI_PIN auth, broadcast edit, dan restore besar', async () => {
  delete process.env.UI_PIN;
  const { app, readEnvFile } = require('../server');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  // Simulasikan .env pengguna yang punya komentar; simpan config tidak boleh menghapusnya.
  fs.writeFileSync(ENV_PATH, `# komentar uji writeEnvFile\n${fs.readFileSync(ENV_PATH, 'utf8')}`, 'utf8');

  try {
    // 1. Auth awal tanpa PIN di localhost -> diizinkan
    let res = await fetch(`${baseUrl}/api/auth/status`);
    let body = await res.json();
    assert.equal(body.authRequired, false);
    assert.equal(body.authenticated, true);

    // 2. ALLOWED_GROUPS lama dipertahankan sebagai fallback; izin baru dari toggle grup.
    const allowedSebelumnya = readEnvFile().ALLOWED_GROUPS || '';
    res = await fetch(`${baseUrl}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        BOT_PREFIX: '!',
        OWNER_NUMBER: '+62 812-3456-7890',
        CHROME_PATH: '',
        CHROME_ARGS: '--no-sandbox',
        GROUP_ONLY: true,
        ALLOWED_GROUPS: '111@g.us\n222@g.us',
        UI_PORT: '3000',
        AUTO_START_BOT: true,
        UI_PIN: '4321',
      }),
    });
    assert.equal(res.status, 200);
    const env = readEnvFile();
    assert.equal(env.GROUP_ONLY, 'true');
    assert.equal(env.AUTO_START_BOT, 'true');
    assert.equal(env.OWNER_NUMBER, '6281234567890');
    assert.equal(env.ALLOWED_GROUPS, allowedSebelumnya);
    assert.match(fs.readFileSync(ENV_PATH, 'utf8'), /# komentar uji writeEnvFile/);

    // 3. Setelah UI_PIN diatur, akses tanpa cookie/header ditolak (401)
    res = await fetch(`${baseUrl}/api/status`);
    assert.equal(res.status, 401);

    // 4. Header X-UI-Pin (dipakai shortcut Termux) berhasil
    res = await fetch(`${baseUrl}/api/status`, {
      headers: { 'X-UI-Pin': '4321' },
    });
    assert.equal(res.status, 200);

    // 4b. PIN di .env mengalahkan UI_PIN dari environment OS (v1.0.3)
    process.env.UI_PIN = 'pin-env-lama';
    res = await fetch(`${baseUrl}/api/status`, {
      headers: { 'X-UI-Pin': '4321' },
    });
    assert.equal(res.status, 200);
    res = await fetch(`${baseUrl}/api/status`, {
      headers: { 'X-UI-Pin': 'pin-env-lama' },
    });
    assert.equal(res.status, 401);
    // Kembalikan state rate-limit sebelum rangkaian brute-force di akhir.
    res = await fetch(`${baseUrl}/api/status`, {
      headers: { 'X-UI-Pin': '4321' },
    });
    assert.equal(res.status, 200);
    delete process.env.UI_PIN;

    // 5. Login cookie berhasil & login PIN salah ditolak
    res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '0000' }),
    });
    assert.equal(res.status, 401);

    res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '4321' }),
    });
    assert.equal(res.status, 200);
    const cookie = res.headers.get('set-cookie').split(';')[0];

    // 5b. Body broadcast kosong/null harus 400, bukan 500.
    res = await fetch(`${baseUrl}/api/broadcasts`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(res.status, 400);

    // 6. Tolak CHROME_PATH palsu dan CHROME_ARGS invalid
    res = await fetch(`${baseUrl}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        BOT_PREFIX: '!',
        CHROME_PATH: 'C:\\nonexistent\\evil.exe',
        UI_PORT: '3000',
      }),
    });
    assert.equal(res.status, 400);

    res = await fetch(`${baseUrl}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        BOT_PREFIX: '!',
        CHROME_ARGS: 'not-a-flag',
        UI_PORT: '3000',
      }),
    });
    assert.equal(res.status, 400);

    // 7. Broadcast edit hanya ubah pesan -> lastRunDate tidak terhapus
    const broadcasts = require('../src/services/broadcasts');
    broadcasts.writeAll([
      {
        id: 'bc-daily-1',
        name: 'Pagi',
        message: 'Selamat pagi',
        chatId: 'all',
        type: 'daily',
        value: '07:00',
        enabled: true,
        lastRun: '2026-11-29T00:00:00.000Z',
        lastRunDate: '2026-11-29',
        sent: false,
      },
    ]);
    res = await fetch(`${baseUrl}/api/broadcasts/bc-daily-1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Pagi Update',
        message: 'Selamat pagi semua',
        chatId: 'all',
        type: 'daily',
        value: '07:00',
        enabled: true,
      }),
    });
    assert.equal(res.status, 200);
    assert.equal(broadcasts.readAll()[0].lastRunDate, '2026-11-29');

    // 7b. Pengaturan sambutan tersimpan & bisa dioverride per grup
    res = await fetch(`${baseUrl}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        rules: 'Aturan global',
        welcomeEnabled: true,
        welcomeMessage: 'Halo {mention} di {group}',
      }),
    });
    assert.equal(res.status, 200);
    const savedSettings = (await res.json()).settings;
    assert.equal(savedSettings.welcomeEnabled, true);
    assert.equal(savedSettings.welcomeMessage, 'Halo {mention} di {group}');

    res = await fetch(`${baseUrl}/api/groups/321@g.us`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        prefix: '',
        rules: '',
        welcomeEnabled: false,
        welcomeMessage: 'Khusus {sender}',
      }),
    });
    assert.equal(res.status, 200);
    const savedGroup = (await res.json()).settings;
    assert.equal(savedGroup.welcomeEnabled, false);
    assert.equal(savedGroup.welcomeMessage, 'Khusus {sender}');

    // 7c. Izin, perintah, dan auto-reply benar-benar tersimpan per grup
    const groupContent = require('../src/services/groupContent');
    groupContent.writeCommands('321@g.us', []);
    groupContent.writeAuto('321@g.us', []);
    res = await fetch(`${baseUrl}/api/groups/321@g.us`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).settings.enabled, false);

    res = await fetch(`${baseUrl}/api/groups/321@g.us/commands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: 'info', description: 'Info grup', reply: 'Info dari grup', enabled: true }),
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).item.name, 'info');

    // Rename perintah grup lewat field name, bukan memaksa nama lama dari URL.
    res = await fetch(`${baseUrl}/api/groups/321@g.us/commands/info`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: 'info2', description: 'Info baru', reply: 'Info baru grup', enabled: true }),
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).item.name, 'info2');
    assert.equal(groupContent.readCommands('321@g.us')[0].name, 'info2');

    res = await fetch(`${baseUrl}/api/groups/321@g.us/autoreplies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ keyword: 'promo', match: 'contains', reply: 'Promo grup', enabled: true }),
    });
    assert.equal(res.status, 200);
    const autoGrup = (await res.json()).item;

    res = await fetch(`${baseUrl}/api/groups`, { headers: { Cookie: cookie } });
    const daftarGrup = await res.json();
    const grup = daftarGrup.find((g) => g.id === '321@g.us');
    assert.equal(grup.allowed, false);
    assert.equal(grup.commands.length, 1);
    assert.equal(grup.autoReplies.length, 1);

    res = await fetch(`${baseUrl}/api/groups/321@g.us/autoreplies/${autoGrup.id}/toggle`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).enabled, false);

    // 8. Restore payload > 150 KB tidak ditolak 413 dan menyaring duplikat
    const bigChats = {};
    for (let i = 0; i < 4000; i++) {
      bigChats[`group${i}@g.us`] = { [`62800000${i}@c.us`]: i + 1 };
    }
    const bigBackup = {
      version: 1,
      data: {
        customCommands: [
          { name: 'help', reply: 'hacked', enabled: true },
          { name: 'info', reply: 'Info valid', enabled: true },
          { name: 'info', reply: 'Duplikat', enabled: true },
        ],
        stats: { chats: bigChats, days: {}, total: 999 },
      },
    };
    const jsonPayload = JSON.stringify(bigBackup);
    assert.ok(Buffer.byteLength(jsonPayload) > 150 * 1024);

    res = await fetch(`${baseUrl}/api/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: jsonPayload,
    });
    assert.equal(res.status, 200);

    const { readCustomRaw } = require('../src/commands/custom');
    const restoredCmds = readCustomRaw();
    assert.equal(restoredCmds.length, 2);
    assert.equal(restoredCmds[0].name, 'help');
    assert.equal(restoredCmds[1].name, 'info');

    // Endpoint /api tidak dikenal mengembalikan 404 JSON
    res = await fetch(`${baseUrl}/api/tidak-ada`, { headers: { Cookie: cookie } });
    assert.equal(res.status, 404);

    // 9. Quick toggle PATCH untuk command, auto-reply, dan broadcast
    res = await fetch(`${baseUrl}/api/commands/info/toggle`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).enabled, false);

    res = await fetch(`${baseUrl}/api/broadcasts/bc-daily-1/toggle`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).enabled, false);

    const autoReplySvc = require('../src/services/autoReply');
    const firstAr = autoReplySvc.readAutoRaw()[0];
    if (firstAr) {
      res = await fetch(`${baseUrl}/api/autoreplies/${firstAr.id}/toggle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ enabled: false }),
      });
      assert.equal(res.status, 200);
      assert.equal((await res.json()).enabled, false);
    }

    // 10. Status summary & aset PWA tersaji dengan benar
    res = await fetch(`${baseUrl}/api/status`, { headers: { Cookie: cookie } });
    const statusBody = await res.json();
    assert.ok(statusBody.summary && typeof statusBody.summary.today === 'number');

    for (const asset of ['/styles.css', '/i18n.js', '/app.js', '/sw.js', '/manifest.webmanifest']) {
      res = await fetch(`${baseUrl}${asset}`);
      assert.equal(res.status, 200, `${asset} harus tersedia`);
    }

    // 11. Validasi target auto-reply & duplikasi lintas target
    res = await fetch(`${baseUrl}/api/autoreplies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        keyword: 'tes-target',
        match: 'contains',
        scope: 'selected',
        targets: [],
        reply: 'Harus gagal tanpa target',
      }),
    });
    assert.equal(res.status, 400);

    res = await fetch(`${baseUrl}/api/autoreplies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        keyword: 'tes-target',
        match: 'contains',
        scope: 'selected',
        targets: ['g1@g.us'],
        reply: 'Untuk G1',
      }),
    });
    assert.equal(res.status, 200);

    // Kata kunci sama untuk target berbeda diperbolehkan
    res = await fetch(`${baseUrl}/api/autoreplies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        keyword: 'tes-target',
        match: 'contains',
        scope: 'selected',
        targets: ['private'],
        reply: 'Untuk Pribadi',
      }),
    });
    assert.equal(res.status, 200);

    // Kata kunci dan target yang sama persis ditolak
    res = await fetch(`${baseUrl}/api/autoreplies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        keyword: 'tes-target',
        match: 'contains',
        scope: 'selected',
        targets: ['private'],
        reply: 'Duplikat',
      }),
    });
    assert.equal(res.status, 400);

    // 12. Cookie malformed tidak boleh menyebabkan 500
    res = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: 'botwa_session=%' },
    });
    assert.equal(res.status, 200);

    // 13. Target auto-reply harus JID valid
    res = await fetch(`${baseUrl}/api/autoreplies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        keyword: 'tes-jid',
        match: 'contains',
        scope: 'selected',
        targets: ['__proto__'],
        reply: 'Tidak boleh tersimpan',
      }),
    });
    assert.equal(res.status, 400);

    // 14. Backup tidak membocorkan PIN
    res = await fetch(`${baseUrl}/api/backup`, { headers: { Cookie: cookie } });
    assert.equal(res.status, 200);
    const backup = await res.json();
    assert.equal(backup.env.UI_PIN, '');
    assert.equal(backup.hasUiPin, true);
    assert.equal(backup.data.groupCommands['321@g.us'][0].name, 'info2');
    assert.equal(backup.data.groupAutoReplies['321@g.us'][0].keyword, 'promo');

    // 15. Validasi JID broadcast & aktif ulang broadcast once
    res = await fetch(`${baseUrl}/api/broadcasts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'JID invalid',
        message: 'Halo',
        chatId: 'asal-asalan',
        type: 'once',
        value: '2030-01-01T08:00',
      }),
    });
    assert.equal(res.status, 400);

    const broadcastsSvc = require('../src/services/broadcasts');
    broadcastsSvc.writeAll([{
      id: 'bc-once-retry',
      name: 'Sekali jalan',
      message: 'Halo',
      chatId: 'all',
      type: 'once',
      value: '2020-01-01T08:00',
      enabled: false,
      sent: true,
    }]);
    res = await fetch(`${baseUrl}/api/broadcasts/bc-once-retry/toggle`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ enabled: true }),
    });
    assert.equal(res.status, 200);
    assert.equal(broadcastsSvc.readAll()[0].sent, false);

    broadcastsSvc.markPartial('bc-once-retry', ['111@g.us']);
    let bc = broadcastsSvc.readAll()[0];
    assert.equal(bc.sent, false);
    assert.equal(bc.enabled, true);
    assert.deepEqual(bc.failedTargets, ['111@g.us']);
    broadcastsSvc.markRan('bc-once-retry');
    bc = broadcastsSvc.readAll()[0];
    assert.equal(bc.sent, true);
    assert.equal(bc.failedTargets, undefined);

    // 16. Restore groupSettings menolak kunci prototype
    res = await fetch(`${baseUrl}/api/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        data: {
          groupSettings: {
            '__proto__': { prefix: 'x' },
            'constructor': { prefix: 'y' },
            '111@g.us': { prefix: '!' },
          },
        },
      }),
    });
    assert.equal(res.status, 200);
    const restoredGroups = require('../src/services/groupSettings').readAll();
    assert.equal(Object.hasOwn(restoredGroups, '__proto__'), false);
    assert.equal(Object.hasOwn(restoredGroups, 'constructor'), false);
    assert.equal(restoredGroups['111@g.us'].prefix, '!');

    // 17. Validasi ID grup lewat PUT/DELETE (v1.0.3)
    res = await fetch(`${baseUrl}/api/groups/__proto__`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ prefix: '!' }),
    });
    assert.equal(res.status, 400);
    res = await fetch(`${baseUrl}/api/groups/111@g.us`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ prefix: '!' }),
    });
    assert.equal(res.status, 200);
    // Endpoint konten grup harus menolak ID non-@g.us secara konsisten.
    res = await fetch(`${baseUrl}/api/groups/111@lid/commands`, {
      headers: { Cookie: cookie },
    });
    assert.equal(res.status, 400);
    res = await fetch(`${baseUrl}/api/groups/111@lid`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ prefix: '!' }),
    });
    assert.equal(res.status, 400);

    // 18. CSRF: cookie auth menolak POST dari origin asing (v1.0.3)
    res = await fetch(`${baseUrl}/api/config`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({ BOT_PREFIX: '!' }),
    });
    assert.equal(res.status, 403);

    // 19. Restore menolak UI_PORT/CHROME_PATH invalid tanpa menimpa .env (v1.0.3)
    res = await fetch(`${baseUrl}/api/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ env: { UI_PORT: 'abc' }, data: {} }),
    });
    assert.equal(res.status, 400);
    assert.equal(readEnvFile().UI_PORT, '3000');
    res = await fetch(`${baseUrl}/api/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ env: { CHROME_PATH: 'C:\\nonexistent\\evil.exe' }, data: {} }),
    });
    assert.equal(res.status, 400);

    // 20. Interval broadcast harus bilangan bulat (v1.0.3)
    res = await fetch(`${baseUrl}/api/broadcasts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Interval desimal',
        message: 'Halo',
        chatId: 'all',
        type: 'interval',
        value: '0.1',
      }),
    });
    assert.equal(res.status, 400);

    // 20b. Item broadcast invalid di restore harus dilewati, bukan menyebabkan 500.
    res = await fetch(`${baseUrl}/api/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ data: { broadcasts: [null] } }),
    });
    assert.equal(res.status, 200);

    // 21. Brute-force lewat header X-UI-PIN tetap kena kunci (lakukan terakhir)
    for (let i = 0; i < 5; i++) {
      res = await fetch(`${baseUrl}/api/status`, { headers: { 'X-UI-PIN': `salah-${i}` } });
      assert.equal(res.status, 401);
    }
    res = await fetch(`${baseUrl}/api/status`, { headers: { 'X-UI-PIN': 'salah-6' } });
    assert.equal(res.status, 429);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('moderasi grup (anti-link/anti-spam) & perintah admin-only', async () => {
  process.env.BOT_PREFIX = '!';
  process.env.GROUP_ONLY = 'false';
  process.env.ALLOWED_GROUPS = '';
  for (const p of ['../src/config', '../src/services/groupAccess', '../src/handlers/messageHandler']) {
    delete require.cache[require.resolve(p)];
  }

  const settingsService = require('../src/services/settings');
  const groupSettings = require('../src/services/groupSettings');
  const groupContent = require('../src/services/groupContent');
  const moderation = require('../src/services/moderation');
  const autoReply = require('../src/services/autoReply');
  const handler = require('../src/handlers/messageHandler');

  const GROUP = '900010@g.us';
  const MEMBER = '620000000001@c.us';
  const ADMIN = '620000000002@c.us';

  autoReply.writeAutoRaw([]);
  groupSettings.writeAll({ [GROUP]: { enabled: true, prefix: '!' } });
  groupContent.writeCommands(GROUP, [
    { name: 'info', description: 'Info grup', reply: 'Info khusus grup', enabled: true },
  ]);
  settingsService.writeSettings({
    ...settingsService.DEFAULTS,
    moderationEnabled: true,
    antiLinkEnabled: true,
    antiSpamEnabled: false,
    linkWhitelist: 'youtube.com',
    moderationWarnMessage: '⚠️ {mention} pesanmu dihapus: {reason}',
    adminOnlyCommands: ['info'],
  });
  moderation.resetSpamTracker();

  const buatPesan = (body, opts = {}) => {
    const replies = [];
    const msg = {
      from: GROUP,
      author: opts.author || MEMBER,
      body,
      fromMe: false,
      deleted: false,
      async reply(text) { replies.push(text); },
      async delete() { msg.deleted = true; },
      async getContact() { return { pushname: 'Anggota' }; },
      async getChat() {
        return {
          name: 'Grup Uji',
          participants: (opts.admins || []).map((id) => ({ id: { _serialized: id }, isAdmin: true })),
        };
      },
    };
    return { msg, replies };
  };

  // Deteksi link: normalisasi whitelist & domain.
  assert.deepEqual(moderation.parseWhitelist('https://www.YouTube.com/watch, discord.gg/server'), [
    'youtube.com',
    'discord.gg',
  ]);
  assert.equal(moderation.findLink('cek https://youtube.com/watch?v=1', 'youtube.com'), null);
  assert.equal(moderation.findLink('cek https://bit.ly/promo', 'youtube.com'), 'https://bit.ly/promo');

  // 1) Link dari anggota biasa dihapus + peringatan.
  let { msg, replies } = buatPesan('promo https://bit.ly/promo');
  await handler(msg);
  assert.equal(msg.deleted, true);
  assert.match(replies[0], /link tidak diizinkan/);

  // 2) Link ke domain whitelist tidak dihapus.
  ({ msg, replies } = buatPesan('tonton https://youtube.com/watch?v=abc'));
  await handler(msg);
  assert.equal(msg.deleted, false);

  // 3) Override grup bisa mematikan anti-link walau global aktif.
  groupSettings.update(GROUP, { antiLinkEnabled: false });
  ({ msg, replies } = buatPesan('lagi https://bit.ly/promo'));
  await handler(msg);
  assert.equal(msg.deleted, false);
  groupSettings.update(GROUP, { antiLinkEnabled: undefined });

  // 4) Admin grup tidak dimoderasi (tanpa perlu di-whitelist).
  ({ msg, replies } = buatPesan('admin share https://bit.ly/promo', { author: ADMIN, admins: [ADMIN] }));
  await handler(msg);
  assert.equal(msg.deleted, false);

  // 5) Perintah admin-only ditolak untuk anggota biasa.
  ({ msg, replies } = buatPesan('!info'));
  await handler(msg);
  assert.equal(replies.length, 1);
  assert.match(replies[0], /hanya bisa dipakai admin grup/);

  // 6) Perintah admin-only dijalankan untuk admin grup.
  ({ msg, replies } = buatPesan('!info', { author: ADMIN, admins: [ADMIN] }));
  await handler(msg);
  assert.deepEqual(replies, ['Info khusus grup']);

  // 7) Anti-spam: pesan ke-4 dalam jendela waktu dihapus, tiga pertama lolos.
  settingsService.writeSettings({
    ...settingsService.readSettings(),
    antiLinkEnabled: false,
    antiSpamEnabled: true,
    antiSpamMax: 3,
    antiSpamWindow: 60,
  });
  moderation.resetSpamTracker();
  const hasilSpam = [];
  for (let i = 1; i <= 4; i++) {
    const pesan = buatPesan(`pesan ${i}`);
    await handler(pesan.msg);
    hasilSpam.push(pesan.msg.deleted);
  }
  assert.deepEqual(hasilSpam, [false, false, false, true]);

  // 8) Jalur API dashboard: simpan pengaturan moderasi global & override grup.
  // Modul server dimuat ulang agar status kunci brute-force dari test sebelumnya
  // tidak terbawa; PIN diambil dari .env supaya autentikasi tetap berlaku.
  delete require.cache[require.resolve('../server')];
  const serverModule = require('../server');
  const server = http.createServer(serverModule.app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const uiPin = String(serverModule.readEnvFile().UI_PIN || '').trim();
  const headers = { 'Content-Type': 'application/json', ...(uiPin ? { 'X-UI-PIN': uiPin } : {}) };
  try {
    let res = await fetch(`${baseUrl}/api/settings`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        rules: 'Aturan uji',
        moderationEnabled: true,
        antiLinkEnabled: true,
        antiSpamEnabled: true,
        antiSpamMax: '7',
        antiSpamWindow: '45',
        linkWhitelist: 'youtube.com, https://discord.gg/invite',
        moderationWarnMessage: 'Hapus: {reason}',
        adminOnlyCommands: '!Tagall, menu',
      }),
    });
    assert.equal(res.status, 200);
    const settingsApi = await (await fetch(`${baseUrl}/api/settings`, { headers })).json();
    assert.equal(settingsApi.antiSpamMax, 7);
    assert.equal(settingsApi.antiSpamWindow, 45);
    assert.deepEqual(settingsApi.adminOnlyCommands, ['tagall', 'menu']);
    assert.equal(settingsApi.moderationEnabled, true);

    res = await fetch(`${baseUrl}/api/groups/${encodeURIComponent(GROUP)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ moderationEnabled: false, antiLinkEnabled: true, adminOnlyCommands: 'info' }),
    });
    assert.equal(res.status, 200);
    const grupApi = await (await fetch(`${baseUrl}/api/groups`, { headers })).json();
    const grupUji = grupApi.find((item) => item.id === GROUP);
    assert.equal(grupUji.settings.moderationEnabled, false);
    assert.equal(grupUji.settings.antiLinkEnabled, true);
    assert.deepEqual(grupUji.settings.adminOnlyCommands, ['info']);

    // Nilai kosong pada daftar perintah = kembali ke global (override dihapus).
    res = await fetch(`${baseUrl}/api/groups/${encodeURIComponent(GROUP)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ adminOnlyCommands: '' }),
    });
    assert.equal(res.status, 200);
    const grupReset = (await (await fetch(`${baseUrl}/api/groups`, { headers })).json())
      .find((item) => item.id === GROUP);
    assert.equal(grupReset.settings.adminOnlyCommands, undefined);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  // Bersihkan data uji.
  groupSettings.remove(GROUP);
  const semuaCmd = groupContent.readMap(groupContent.COMMANDS_FILE);
  delete semuaCmd[GROUP];
  groupContent.writeMap(groupContent.COMMANDS_FILE, semuaCmd);
  settingsService.writeSettings({ ...settingsService.DEFAULTS });
  moderation.resetSpamTracker();
  autoReply.writeAutoRaw([]);

  process.env.BOT_PREFIX = snapshot.processEnv.BOT_PREFIX ?? '';
  process.env.GROUP_ONLY = snapshot.processEnv.GROUP_ONLY ?? '';
  process.env.ALLOWED_GROUPS = snapshot.processEnv.ALLOWED_GROUPS ?? '';
});

test('API: hapus konfigurasi global & pengaturan auto-reconnect', async () => {
  delete require.cache[require.resolve('../server')];
  const serverModule = require('../server');

  const settings = require('../src/services/settings');
  const custom = require('../src/commands/custom');
  const autoReply = require('../src/services/autoReply');
  const broadcasts = require('../src/services/broadcasts');

  settings.writeSettings({ rules: 'Akan dihapus', welcomeEnabled: true, adminOnlyCommands: ['tagall'] });
  custom.writeCustomRaw([{ name: 'sapa', description: 'Sapa', reply: 'Halo', enabled: true }]);
  autoReply.writeAutoRaw([
    { id: 'a1', keyword: 'halo', reply: 'hai', match: 'contains', scope: 'all', targets: [], enabled: true },
  ]);
  broadcasts.writeAll([
    { id: 'b1', name: 'Harian', message: 'm', chatId: 'all', type: 'daily', value: '08:00', enabled: true },
  ]);

  const server = http.createServer(serverModule.app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const uiPin = String(serverModule.readEnvFile().UI_PIN || '').trim();
  const headers = { 'Content-Type': 'application/json', ...(uiPin ? { 'X-UI-PIN': uiPin } : {}) };

  try {
    // Nilai auto-reconnect diekspos sebagai boolean di konfigurasi.
    const cfgAwal = await (await fetch(`${baseUrl}/api/config`, { headers })).json();
    assert.equal(typeof cfgAwal.AUTO_RECONNECT, 'boolean');

    // Tanpa konfirmasi "HAPUS" endpoint menolak dan tidak menghapus apa pun.
    let res = await fetch(`${baseUrl}/api/reset-config`, {
      method: 'POST',
      headers,
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
    assert.equal(settings.readSettings().rules, 'Akan dihapus');
    assert.equal(custom.readCustomRaw().length, 1);

    res = await fetch(`${baseUrl}/api/reset-config`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ confirm: 'HAPUS' }),
    });
    assert.equal(res.status, 200);

    assert.deepEqual(custom.readCustomRaw(), []);
    assert.deepEqual(autoReply.readAutoRaw(), []);
    assert.deepEqual(broadcasts.readAll(), []);
    const settingsSetelah = settings.readSettings();
    assert.equal(settingsSetelah.rules, settings.DEFAULTS.rules);
    assert.deepEqual(settingsSetelah.adminOnlyCommands, []);
    assert.equal(settingsSetelah.welcomeEnabled, false);

    // AUTO_RECONNECT bisa diubah dari dashboard (.env).
    const cfg = await (await fetch(`${baseUrl}/api/config`, { headers })).json();
    res = await fetch(`${baseUrl}/api/config`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        BOT_PREFIX: cfg.BOT_PREFIX || '!',
        CHROME_PATH: '',
        UI_PORT: cfg.UI_PORT,
        AUTO_RECONNECT: false,
        AUTO_START_BOT: cfg.AUTO_START_BOT,
        GROUP_ONLY: cfg.GROUP_ONLY,
      }),
    });
    assert.equal(res.status, 200);
    assert.equal(serverModule.readEnvFile().AUTO_RECONNECT, 'false');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('auto-reconnect: status & pembatalan saat terputus', async () => {
  const { EventEmitter } = require('events');
  const cp = require('child_process');
  const spawnAsli = cp.spawn;
  const spawned = [];

  // Proses bot palsu: cukup EventEmitter dengan IPC & stdio tiruan.
  cp.spawn = () => {
    const child = new EventEmitter();
    child.pid = 123456;
    child.connected = true;
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.send = () => {};
    child.kill = () => { child.emit('exit', 0, 'SIGTERM'); };
    spawned.push(child);
    return child;
  };

  delete require.cache[require.resolve('../server')];
  let serverModule;
  let server;
  try {
    serverModule = require('../server');
    const envAwal = serverModule.readEnvFile();
    // Test sebelumnya bisa saja mematikan AUTO_RECONNECT; paksa aktif dulu.
    serverModule.writeEnvFile({ ...envAwal, AUTO_RECONNECT: 'true' });
    server = http.createServer(serverModule.app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const uiPin = String(envAwal.UI_PIN || '').trim();
    const headers = { 'Content-Type': 'application/json', ...(uiPin ? { 'X-UI-PIN': uiPin } : {}) };

    let res = await fetch(`${baseUrl}/api/bot/start`, { method: 'POST', headers });
    assert.equal(res.status, 200);
    assert.equal(spawned.length, 1);

    // WhatsApp terputus -> bot masuk mode reconnect (bukan diam di "disconnected").
    spawned[0].emit('message', { type: 'disconnected', reason: 'test' });
    let status = await (await fetch(`${baseUrl}/api/status`, { headers })).json();
    assert.equal(status.state, 'reconnecting');
    assert.match(
      status.logs.map((l) => l.text).join('\n'),
      /Menyambung ulang dalam 5 detik \(percobaan 1\/5\)/
    );

    // Stop manual membatalkan jadwal reconnect.
    res = await fetch(`${baseUrl}/api/bot/stop`, { method: 'POST', headers });
    assert.equal(res.status, 200);
    status = await (await fetch(`${baseUrl}/api/status`, { headers })).json();
    assert.equal(status.state, 'stopped');
    assert.equal(status.running, false);

    // AUTO_RECONNECT=false -> tetap "disconnected" dan tidak dijadwalkan ulang.
    serverModule.writeEnvFile({ ...envAwal, AUTO_RECONNECT: 'false' });
    await fetch(`${baseUrl}/api/bot/start`, { method: 'POST', headers });
    assert.equal(spawned.length, 2);
    spawned[1].emit('message', { type: 'disconnected', reason: 'test' });
    status = await (await fetch(`${baseUrl}/api/status`, { headers })).json();
    assert.equal(status.state, 'disconnected');
    assert.match(
      status.logs.map((l) => l.text).join('\n'),
      /Auto-reconnect nonaktif/
    );

    await fetch(`${baseUrl}/api/bot/stop`, { method: 'POST', headers });
    serverModule.writeEnvFile(envAwal);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    cp.spawn = spawnAsli;
  }
});

test('quietHours: jendela malam, siang, dan nonaktif', () => {
  const qh = require('../src/services/quietHours');
  const malam = { quietHoursEnabled: true, quietStart: '22:00', quietEnd: '07:00' };

  // 15:00Z = 22:00 WIB (batas mulai, inklusif)
  assert.equal(qh.isActive(malam, new Date('2026-12-02T15:00:00Z')), true);
  // 16:59Z = 23:59 WIB
  assert.equal(qh.isActive(malam, new Date('2026-12-02T16:59:00Z')), true);
  // 00:00Z = 07:00 WIB (batas selesai, eksklusif)
  assert.equal(qh.isActive(malam, new Date('2026-12-02T00:00:00Z')), false);
  // 03:00Z = 10:00 WIB
  assert.equal(qh.isActive(malam, new Date('2026-12-02T03:00:00Z')), false);

  // Jendela siang (tidak melewati tengah malam): 12:00-13:00 WIB
  const siang = { quietHoursEnabled: true, quietStart: '12:00', quietEnd: '13:00' };
  assert.equal(qh.isActive(siang, new Date('2026-12-02T05:30:00Z')), true);
  assert.equal(qh.isActive(siang, new Date('2026-12-02T06:00:00Z')), false);

  assert.equal(
    qh.isActive({ ...malam, quietHoursEnabled: false }, new Date('2026-12-02T15:00:00Z')),
    false
  );
  assert.deepEqual(qh.config({ quietStart: '25:00', quietEnd: '7:00' }), {
    enabled: false,
    start: '22:00',
    end: '07:00',
  });
});

test('settings: jam tenang, daftar abaikan, dan batas laju tervalidasi', () => {
  const settings = require('../src/services/settings');
  const effective = require('../src/services/effective');
  const original = settings.readSettings();
  try {
    const saved = settings.writeSettings({
      ...original,
      quietHoursEnabled: 'true',
      quietStart: '25:00',
      quietEnd: '7:00',
      ignoredNumbers: '+62 812-3456-7890, 120363123@g.us, abc',
      commandCooldownSeconds: '999',
      tagallCooldownSeconds: -5,
      autoReplyCooldownMinutes: '15',
    });

    assert.equal(saved.quietHoursEnabled, true);
    assert.equal(saved.quietStart, '22:00');
    assert.equal(saved.quietEnd, '07:00');
    assert.equal(saved.ignoredNumbers, '6281234567890, 120363123@g.us');
    assert.equal(saved.commandCooldownSeconds, 300);
    assert.equal(saved.tagallCooldownSeconds, 0);
    assert.equal(saved.autoReplyCooldownMinutes, 15);

    assert.equal(effective.isIgnored('6281234567890@c.us', '6281234567890@c.us'), true);
    assert.equal(effective.isIgnored('120363123@g.us', '628999@c.us'), true);
    assert.equal(effective.isIgnored('999@g.us', '628999@c.us'), false);
  } finally {
    settings.writeSettings(original);
  }
});

test('rateLimit: batas perintah, tagall, dan auto-reply', () => {
  const rl = require('../src/services/rateLimit');
  rl.reset();

  assert.equal(rl.commandAllowed('c', 's', 5, 1000).allowed, true);
  const ditahan = rl.commandAllowed('c', 's', 5, 2000);
  assert.equal(ditahan.allowed, false);
  assert.equal(ditahan.waitSec, 4);
  // Pengirim lain tidak terpengaruh, dan jendela berlalu membuka kembali.
  assert.equal(rl.commandAllowed('c', 'lain', 5, 2000).allowed, true);
  assert.equal(rl.commandAllowed('c', 's', 5, 7000).allowed, true);

  assert.equal(rl.namedCooldown('tagall', 'c', 's', 60, 10000).allowed, true);
  assert.equal(rl.namedCooldown('tagall', 'c', 's', 60, 20000).allowed, false);
  // Nama perintah lain punya jendela sendiri.
  assert.equal(rl.namedCooldown('cmd:info', 'c', 's', 60, 20000).allowed, true);

  assert.equal(rl.autoReplyAllowed('c', 's', 10, 30000).allowed, true);
  assert.equal(rl.autoReplyAllowed('c', 's', 10, 30000 + 10 * 60000 - 1).allowed, false);
  assert.equal(rl.autoReplyAllowed('c', 's', 10, 30000 + 10 * 60000).allowed, true);

  // 0 berarti fitur mati, bukan memblokir.
  assert.equal(rl.commandAllowed('c', 's', 0, 100).allowed, true);
  assert.equal(rl.commandAllowed('c', 's', 0, 101).allowed, true);
  rl.reset();
});
test('stats: event perintah, moderasi, AI, error kirim & aktivitas grup', () => {
  const stats = require('../src/services/stats');
  const original = stats.exportData();
  try {
    stats.replace({
      chats: { 'a@g.us': { 'x@c.us': 3, 'y@c.us': 2 }, 'b@c.us': { 'b@c.us': 1 } },
      days: {},
      names: {},
      total: 6,
      events: { commands: { tagall: 3, menu: 1 }, moderation: 4, aiOk: 2, aiFail: 1, sendErrors: 3 },
    }, true);

    stats.recordCommand('menu');
    stats.recordModeration();
    stats.recordAi(true);
    stats.recordAi(false);
    stats.recordSendError();

    const memori = stats.snapshot();
    assert.equal(memori.events.commands.menu, 2);
    assert.equal(memori.events.moderation, 5);
    assert.equal(memori.events.aiOk, 3);
    assert.equal(memori.events.aiFail, 2);
    assert.equal(memori.events.sendErrors, 4);

    const ringkasan = stats.summary();
    assert.equal(ringkasan.groupsTop[0].id, 'a@g.us');
    assert.equal(ringkasan.groupsTop[0].messages, 5);
    assert.equal(ringkasan.groupsTop[0].senders, 2);
    assert.equal(ringkasan.groupsTop.length, 1); // chat pribadi tidak dihitung
    assert.equal(ringkasan.topCommands[0][0], 'tagall');
    assert.equal(ringkasan.topCommands[0][1], 3);
  } finally {
    stats.replace(original, true);
  }
});

test('moderation: riwayat audit mencatat penghapusan pesan', async () => {
  const config = require('../src/config');
  const settings = require('../src/services/settings');
  const moderation = require('../src/services/moderation');
  const moderationLog = require('../src/services/moderationLog');
  const originalSettings = settings.readSettings();
  const originalLog = moderationLog.readAll();

  const sender = config.ownerNumber === '629000111' ? '629000112@c.us' : '629000111@c.us';
  try {
    moderation.resetSpamTracker();
    moderationLog.clear();
    settings.writeSettings({
      ...originalSettings,
      moderationEnabled: true,
      antiLinkEnabled: true,
      antiSpamEnabled: false,
      linkWhitelist: 'contoh.com',
    });

    let dihapus = false;
    const msg = {
      from: '555@g.us',
      author: sender,
      body: 'cek https://jahat.example/x',
      async getChat() { return { participants: [] }; },
      async reply() {},
      async delete() { dihapus = true; },
    };

    assert.equal(await moderation.handle(msg), true);
    assert.equal(dihapus, true);

    const log = moderationLog.readAll();
    assert.equal(log.length, 1);
    assert.equal(log[0].chatId, '555@g.us');
    assert.equal(log[0].sender, sender);
    assert.match(log[0].reason, /link/i);
    assert.equal(log[0].deleted, true);
    assert.match(log[0].text, /jahat\.example/);
  } finally {
    moderationLog.replaceAll(originalLog);
    settings.writeSettings(originalSettings);
    moderation.resetSpamTracker();
  }
});

test('aiReply: batas harian per chat dihormati sebelum memanggil API', async () => {
  const aiReply = require('../src/services/aiReply');
  const configFile = aiReply.FILE;
  const usageFile = aiReply.USAGE_FILE;
  const originalConfig = fs.existsSync(configFile) ? fs.readFileSync(configFile, 'utf8') : null;
  const originalUsage = fs.existsSync(usageFile) ? fs.readFileSync(usageFile, 'utf8') : null;

  const originalFetch = global.fetch;
  let dipanggil = 0;
  global.fetch = async () => {
    dipanggil += 1;
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ choices: [{ message: { content: 'Halo!' } }] }),
    };
  };

  try {
    fs.rmSync(configFile, { force: true });
    fs.rmSync(usageFile, { force: true });
    assert.ok(aiReply.update({
      enabled: true,
      scope: 'all',
      baseUrl: 'https://api.contoh.test/v1',
      model: 'model-uji',
      apiKey: 'kunci-uji',
      dailyLimit: 1,
    }).value);

    // Chat baru tanpa pemakaian tetap dilayani.
    const pertama = await aiReply.replyWithMeta('620000111@c.us', 'Halo');
    assert.equal(pertama.ok, true);
    assert.equal(pertama.text, 'Halo!');
    assert.equal(aiReply.usageFor('620000111@c.us'), 1);

    // Chat yang sudah mencapai batas ditolak tanpa memanggil API.
    const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    fs.writeFileSync(usageFile, JSON.stringify({ date: hariIni, chats: { '620000222@c.us': 1 } }), 'utf8');
    const sebelum = dipanggil;
    const ditolak = await aiReply.replyWithMeta('620000222@c.us', 'Halo lagi');
    assert.equal(ditolak.ok, false);
    assert.equal(ditolak.reason, 'limit');
    assert.equal(dipanggil, sebelum);
    assert.equal(aiReply.readForUi().dailyLimit, 1);
  } finally {
    global.fetch = originalFetch;
    if (originalConfig === null) fs.rmSync(configFile, { force: true });
    else fs.writeFileSync(configFile, originalConfig, 'utf8');
    if (originalUsage === null) fs.rmSync(usageFile, { force: true });
    else fs.writeFileSync(usageFile, originalUsage, 'utf8');
  }
});
test('messageHandler: abaikan, jam tenang, dan cooldown perintah/auto-reply', async () => {
  process.env.BOT_PREFIX = '!';
  process.env.GROUP_ONLY = 'false';
  process.env.ALLOWED_GROUPS = '';
  for (const modul of ['../src/config', '../src/services/effective', '../src/handlers/messageHandler']) {
    delete require.cache[require.resolve(modul)];
  }

  const settings = require('../src/services/settings');
  const autoReply = require('../src/services/autoReply');
  const rateLimit = require('../src/services/rateLimit');
  const qh = require('../src/services/quietHours');
  const handler = require('../src/handlers/messageHandler');
  const originalSettings = settings.readSettings();
  const originalAuto = autoReply.readAutoRaw();

  autoReply.writeAutoRaw([{
    id: 'uji-halo',
    keyword: 'halo',
    match: 'starts',
    scope: 'all',
    targets: [],
    reply: 'Halo!',
    enabled: true,
  }]);

  const replies = [];
  const makeMsg = (overrides = {}) => ({
    from: '950001@g.us',
    author: '628555@c.us',
    body: '',
    fromMe: false,
    async reply(text) { replies.push(text); },
    async getContact() { return { pushname: 'Tester' }; },
    ...overrides,
  });

  try {
    // Nomor diabaikan: tidak ada balasan sama sekali.
    settings.writeSettings({ ...originalSettings, ignoredNumbers: '628555', quietHoursEnabled: false, commandCooldownSeconds: 0, autoReplyCooldownMinutes: 0 });
    rateLimit.reset();
    replies.length = 0;
    await handler(makeMsg({ body: 'halo' }));
    assert.equal(replies.length, 0);

    // Auto-reply kedua ke pengirim sama ditahan selama jendela cooldown.
    settings.writeSettings({ ...originalSettings, ignoredNumbers: '', autoReplyCooldownMinutes: 10, quietHoursEnabled: false });
    rateLimit.reset();
    replies.length = 0;
    await handler(makeMsg({ body: 'halo' }));
    await handler(makeMsg({ body: 'halo lagi' }));
    assert.equal(replies.length, 1);

    // Jam tenang menghentikan auto-reply, tetapi perintah tetap jalan.
    const cur = qh.jakartaMinutes(new Date());
    const fmt = (m) => {
      const v = ((m % 1440) + 1440) % 1440;
      return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
    };
    settings.writeSettings({
      ...originalSettings,
      ignoredNumbers: '',
      autoReplyCooldownMinutes: 0,
      quietHoursEnabled: true,
      quietStart: fmt(cur - 30),
      quietEnd: fmt(cur + 30),
    });
    rateLimit.reset();
    replies.length = 0;
    await handler(makeMsg({ body: 'halo' }));
    assert.equal(replies.length, 0);
    // Perintah bawaan sudah dihapus: '!ping' bukan perintah lagi, jadi dijawab
    // "tidak dikenal" (tetap satu balasan, bukan diabaikan).
    await handler(makeMsg({ body: '!ping' }));
    assert.equal(replies.length, 1);
    assert.match(replies[0], /tidak dikenal/i);

    // Cooldown umum perintah: perintah kustom kedua dari pengirim sama
    // diabaikan selama jendela 30 detik.
    const customCommands = require('../src/commands/custom');
    customCommands.writeCustomRaw([{ name: 'ping', description: 'Cek hidup', reply: 'pong', enabled: true, scope: 'all' }]);
    settings.writeSettings({ ...originalSettings, quietHoursEnabled: false, commandCooldownSeconds: 30 });
    rateLimit.reset();
    replies.length = 0;
    await handler(makeMsg({ body: '!ping' }));
    await handler(makeMsg({ body: '!ping' }));
    assert.equal(replies.length, 1);
    assert.match(replies[0], /pong/i);
    customCommands.writeCustomRaw([]);
  } finally {
    settings.writeSettings(originalSettings);
    autoReply.writeAutoRaw(originalAuto);
    rateLimit.reset();
  }
});
test('API: pengaturan jam tenang, statistik lanjutan, dan riwayat moderasi', async () => {
  delete process.env.UI_PIN;
  // Pastikan akses localhost tanpa PIN untuk rangkaian ini.
  const isiEnv = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/).filter((line) => !/^UI_PIN\s*=/.test(line));
  fs.writeFileSync(ENV_PATH, isiEnv.join('\n'), 'utf8');

  const { app } = require('../server');
  const settings = require('../src/services/settings');
  const moderationLog = require('../src/services/moderationLog');
  const originalSettings = settings.readSettings();
  const originalLog = moderationLog.readAll();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    let res = await fetch(`${baseUrl}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...originalSettings,
        quietHoursEnabled: true,
        quietStart: '21:30',
        quietEnd: '06:15',
        ignoredNumbers: '628123, 120363999@g.us',
        commandCooldownSeconds: 7,
        tagallCooldownSeconds: 0,
        autoReplyCooldownMinutes: 20,
      }),
    });
    assert.equal(res.status, 200);
    const tersimpan = (await res.json()).settings;
    assert.equal(tersimpan.quietHoursEnabled, true);
    assert.equal(tersimpan.quietStart, '21:30');
    assert.equal(tersimpan.quietEnd, '06:15');
    assert.equal(tersimpan.ignoredNumbers, '628123, 120363999@g.us');
    assert.equal(tersimpan.commandCooldownSeconds, 7);
    assert.equal(tersimpan.tagallCooldownSeconds, 0);
    assert.equal(tersimpan.autoReplyCooldownMinutes, 20);

    res = await fetch(`${baseUrl}/api/stats`);
    assert.equal(res.status, 200);
    const statistik = await res.json();
    assert.ok(Array.isArray(statistik.groupsTop));
    assert.ok(Array.isArray(statistik.topCommands));
    assert.ok(statistik.events && typeof statistik.events.moderation === 'number');
    assert.ok(statistik.groupNames && typeof statistik.groupNames === 'object');

    moderationLog.replaceAll([{
      at: new Date().toISOString(),
      chatId: '321@g.us',
      sender: '628123@c.us',
      reason: 'link tidak diizinkan di grup ini',
      text: 'contoh pesan',
      deleted: true,
    }]);
    res = await fetch(`${baseUrl}/api/moderation-log`);
    assert.equal(res.status, 200);
    const riwayat = await res.json();
    assert.equal(riwayat.length, 1);
    assert.equal(riwayat[0].chatId, '321@g.us');
    assert.equal(riwayat[0].deleted, true);

    res = await fetch(`${baseUrl}/api/moderation-log`, { method: 'DELETE' });
    assert.equal(res.status, 200);
    assert.equal(moderationLog.readAll().length, 0);
  } finally {
    settings.writeSettings(originalSettings);
    moderationLog.replaceAll(originalLog);
    await new Promise((resolve) => server.close(resolve));
  }
});
