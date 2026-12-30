const $ = (id) => document.getElementById(id);

let toastTimer = null;
let statusTimer = null;
let currentPrefix = '!';
let currentGroupPrefix = '!';
let autoScrollEnabled = true;
let programmaticScroll = false;
let logFilter = 'all';
let latestLogs = [];
let commandItems = [];
let autoItems = [];
let aiConfig = null;
let broadcastItems = [];
let groupItems = [];
let globalConfigCache = null;
let restorePayload = null;
let deferredInstallPrompt = null;

const TAB_META = {
  dashboard: ['Dashboard', 'Kontrol status, QR & log bot'],
  chat: ['Pesan Chat', 'Perintah kustom, auto-reply & pesan balasan'],
  broadcast: ['Broadcast', 'Jadwalkan pesan otomatis ke grup'],
  group: ['Grup', 'Izin bot dan semua pengaturan per grup'],
  stats: ['Statistik', 'Ringkasan aktivitas pesan & pengirim teratas'],
  config: ['Pengaturan', 'Pengaturan global, Chrome & keamanan PIN'],
  backup: ['Backup & App', 'Cadangkan data, pulihkan & pasang PWA'],
};

// Helper tombol aksi kecil: ikon stroke 2 + label, konsisten dengan tombol statis
const BTN_ICONS = {
  Edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>',
  Hapus: '<polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line>',
  Kirim: '<line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>',
  Atur: '<line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line>',
};

function smallBtn(label, cls) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn ' + (cls || 'ghost') + ' small';
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('stroke', 'currentColor');
  icon.setAttribute('stroke-width', '2');
  icon.setAttribute('stroke-linecap', 'round');
  icon.setAttribute('stroke-linejoin', 'round');
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = BTN_ICONS[label] || BTN_ICONS.Edit;
  btn.appendChild(icon);
  const span = document.createElement('span');
  span.textContent = label;
  btn.appendChild(span);
  return btn;
}

const LABEL_STATE = {
  stopped: 'Bot mati',
  starting: 'Menjalankan...',
  waiting_scan: 'Menunggu scan QR',
  ready: 'Bot aktif',
  disconnected: 'Terputus',
  reconnecting: 'Menyambung ulang...',
  error: 'Error',
};

const HERO_DESC = {
  stopped: 'Bot dalam keadaan mati. Klik Start untuk menyalakan bot.',
  starting: 'Menyiapkan browser & menghubungkan ke WhatsApp Web...',
  waiting_scan: 'Silakan scan QR Code di bawah lewat WhatsApp > Perangkat Tertaut.',
  ready: 'Bot terhubung dan siap merespons pesan secara real-time.',
  disconnected: 'Koneksi WhatsApp terputus. Bot akan mencoba menyambung ulang otomatis.',
  reconnecting: 'Bot sedang menyambung ulang ke WhatsApp secara otomatis...',
  error: 'Terjadi kendala saat menjalankan bot. Periksa log aktivitas di bawah.',
};

const LABEL_MATCH = { contains: 'Mengandung', starts: 'Dimulai dengan', exact: 'Persis sama' };

// ---------- Mode Bot Ringkas ----------
if (new URLSearchParams(location.search).get('mode') === 'bot') {
  document.body.classList.add('mode-bot');
  document.title = 'Bot WhatsApp';
  $('modeSwitch').hidden = false;
}

// ---------- Tema Gelap / Terang ----------
function applyTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('botwa_theme', next); } catch (_) {}
  const meta = $('themeColorMeta');
  if (meta) meta.setAttribute('content', next === 'light' ? '#f0f2f5' : '#0b141a');
  $('iconSun').hidden = next !== 'light';
  $('iconMoon').hidden = next === 'light';
}

function initTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  applyTheme(current);
  $('btnTheme').addEventListener('click', () => {
    const active = document.documentElement.getAttribute('data-theme');
    applyTheme(active === 'light' ? 'dark' : 'light');
  });
}

// ---------- PWA Android ----------
function isStandaloneApp() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;
}

function updatePwaUI() {
  const standalone = isStandaloneApp();
  const topBtn = $('btnInstallPwa');
  const cardBtn = $('btnInstallPwaCard');
  const statusEl = $('pwaStatusText');

  if (standalone) {
    topBtn.hidden = true;
    cardBtn.disabled = true;
    cardBtn.textContent = 'Sudah Terpasang';
    statusEl.textContent = 'Dashboard sudah berjalan sebagai aplikasi Android mandiri (PWA).';
    return;
  }

  topBtn.hidden = !deferredInstallPrompt;
  cardBtn.disabled = false;
  cardBtn.textContent = deferredInstallPrompt ? 'Pasang Aplikasi Sekarang' : 'Cara Pasang di Android';
}

async function triggerPwaInstall() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
    if (choice.outcome === 'accepted') {
      toast('Bot WA sedang dipasang ke layar utama...');
      deferredInstallPrompt = null;
      updatePwaUI();
    }
    return;
  }

  toast('Buka lewat Chrome di alamat http://127.0.0.1:3000/?mode=bot lalu tap menu ⋮ → Install app / Tambahkan ke Layar Utama.', false);
}

function initPwa() {
  if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    updatePwaUI();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updatePwaUI();
    toast('Aplikasi Bot WA berhasil dipasang!');
  });

  $('btnInstallPwa').addEventListener('click', triggerPwaInstall);
  $('btnInstallPwaCard').addEventListener('click', triggerPwaInstall);
  updatePwaUI();
}

// ---------- Utilitas ----------
function toast(message, error = false) {
  const el = $('toast');
  el.textContent = message;
  el.classList.toggle('error', error);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && url !== '/api/auth/login') {
    showAuthGate({ authRequired: true, remoteBlocked: false });
  }
  if (!response.ok) throw new Error(data.error || 'Permintaan gagal.');
  return data;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function createSwitch(checked, onToggle, ariaLabel) {
  const label = document.createElement('label');
  label.className = 'switch';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = Boolean(checked);
  if (ariaLabel) input.setAttribute('aria-label', ariaLabel);
  const slider = document.createElement('span');
  slider.className = 'slider';
  input.addEventListener('change', () => onToggle(input.checked, input));
  label.append(input, slider);
  return label;
}

function insertAtCursor(textarea, token) {
  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? textarea.value.length;
  const before = textarea.value.slice(0, start);
  const after = textarea.value.slice(end);
  textarea.value = before + token + after;
  const pos = start + token.length;
  textarea.focus();
  textarea.setSelectionRange(pos, pos);
}

function initVariableChips(containerId, textareaId) {
  $(containerId).addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-var]');
    if (!btn) return;
    insertAtCursor($(textareaId), btn.dataset.var);
  });
}

// ---------- Notifikasi status bot ----------
const NOTIFY_PREF_KEY = 'botwa_notify';
const STATE_BERMASALAH = new Set(['disconnected', 'reconnecting', 'error']);
let notifyEnabled = false;
let lastBotState = null;

function notifySupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

function simpanPrefNotif(aktif) {
  try { localStorage.setItem(NOTIFY_PREF_KEY, aktif ? '1' : '0'); } catch (_) {}
}

function updateNotifyUI() {
  const toggle = $('cfgNotify');
  const status = $('notifyStatusText');
  const btn = $('btnNotifyPermission');
  if (toggle) toggle.checked = notifyEnabled;

  if (!notifySupported()) {
    if (status) status.textContent = 'Browser ini tidak mendukung notifikasi.';
    if (btn) btn.hidden = true;
    return;
  }
  if (btn) btn.hidden = Notification.permission === 'granted';
  if (!status) return;
  if (Notification.permission === 'granted') {
    status.textContent = notifyEnabled
      ? 'Aktif. Notifikasi muncul walau dashboard di latar belakang.'
      : 'Izin aktif. Aktifkan sakelar untuk menerima notifikasi.';
  } else if (Notification.permission === 'denied') {
    status.textContent = 'Izin ditolak. Ubah lewat pengaturan situs di browser.';
  } else {
    status.textContent = 'Klik "Izinkan" lalu aktifkan sakelar ini.';
  }
}

async function mintaIzinNotifikasi() {
  if (!notifySupported()) {
    toast('Browser ini tidak mendukung notifikasi.', true);
    return false;
  }
  try {
    const hasil = await Notification.requestPermission();
    updateNotifyUI();
    if (hasil === 'granted') {
      toast('Izin notifikasi diberikan.');
      return true;
    }
  } catch (_) {}
  updateNotifyUI();
  toast('Izin notifikasi belum diberikan.', true);
  return false;
}

async function tampilkanNotifikasi(judul, isi) {
  if (!notifyEnabled || !notifySupported() || Notification.permission !== 'granted') return;
  const opsi = { body: isi, icon: '/icon-192.png', badge: '/icon-192.png', tag: 'botwa-status' };
  try {
    // Lewat service worker agar tetap muncul saat tab di latar belakang.
    if (navigator.serviceWorker) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(judul, opsi);
        return;
      }
    }
    new Notification(judul, opsi);
  } catch (_) {}
}

function handleStateNotifications(state) {
  const sebelumnya = lastBotState;
  lastBotState = state;
  if (!sebelumnya || sebelumnya === state) return;

  const duluBermasalah = STATE_BERMASALAH.has(sebelumnya);
  const sekarangBermasalah = STATE_BERMASALAH.has(state);
  if (!duluBermasalah && sekarangBermasalah) {
    tampilkanNotifikasi(
      'Bot WhatsApp terputus',
      `Status: ${LABEL_STATE[state] || state}. Bot mencoba menyambung ulang otomatis.`
    );
  } else if (duluBermasalah && state === 'ready') {
    tampilkanNotifikasi('Bot WhatsApp tersambung lagi', 'Bot kembali aktif dan siap merespons pesan.');
  }
}

function initNotifikasi() {
  try { notifyEnabled = localStorage.getItem(NOTIFY_PREF_KEY) === '1'; } catch (_) { notifyEnabled = false; }
  updateNotifyUI();
}

// ---------- Autentikasi ----------
function showAuthGate(auth) {
  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = null;
  }
  $('appMain').hidden = true;
  $('authGate').hidden = false;
  $('authErr').hidden = true;

  if (auth.offline) {
    $('authTitle').textContent = 'Dashboard Tidak Tersedia';
    $('authDesc').textContent = 'Tidak dapat menghubungi server bot. Pastikan Termux dan node server.js masih berjalan, lalu muat ulang halaman.';
    $('authForm').hidden = true;
  } else if (auth.remoteBlocked) {
    $('authTitle').textContent = 'Akses Jarak Jauh Diblokir';
    $('authDesc').textContent = 'Dashboard belum memiliki UI_PIN, sehingga hanya bisa dibuka dari perangkat yang menjalankan bot (localhost). Buka di perangkat utama lalu atur UI_PIN pada tab Konfigurasi agar aman diakses lewat Wi-Fi.';
    $('authForm').hidden = true;
  } else {
    $('authTitle').textContent = 'Masuk Dashboard Bot WA';
    $('authDesc').textContent = 'Masukkan PIN dashboard untuk melanjutkan.';
    $('authForm').hidden = false;
    $('authPin').value = '';
    $('authPin').focus();
  }
}

function startApp(authRequired) {
  $('authGate').hidden = true;
  $('appMain').hidden = false;
  $('btnLogout').hidden = !authRequired;
  loadPrefixSilent();
  refreshStatus();
  if (statusTimer) clearInterval(statusTimer);
  statusTimer = setInterval(refreshStatus, 2000);
}

async function initAuth() {
  try {
    const auth = await api('/api/auth/status');
    if (auth.authenticated) {
      startApp(auth.authRequired);
    } else {
      showAuthGate(auth);
    }
  } catch (_) {
    showAuthGate({ offline: true });
  }
}

async function loadPrefixSilent() {
  try {
    const c = await api('/api/config');
    currentPrefix = c.BOT_PREFIX || '!';
  } catch (_) {}
}

// ---------- Navigasi Tab ----------
function switchTab(tab) {
  if (!TAB_META[tab]) tab = 'dashboard';
  document.querySelectorAll('.tab').forEach((el) => el.classList.remove('active'));
  $('tab-' + tab).classList.add('active');

  document.querySelectorAll('.nav-item[data-tab], .bnav-item[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  const primaryBottom = ['dashboard', 'chat', 'broadcast', 'stats'];
  $('btnMoreNav').classList.toggle('active', !primaryBottom.includes(tab));

  const [title, sub] = TAB_META[tab];
  $('pageTitle').textContent = title;
  $('pageSub').textContent = sub;
  $('moreSheet').hidden = true;

  if (tab === 'config') loadConfig();
  if (tab === 'chat') { loadCommands(); loadAuto(); loadAi(); }
  if (tab === 'broadcast') loadBroadcasts();
  if (tab === 'group') loadGroups();
  if (tab === 'stats') loadStats();
}

// ---------- Dashboard & Log ----------
function renderLogs() {
  const container = $('logs');
  const filtered = logFilter === 'all'
    ? latestLogs
    : latestLogs.filter((l) => l.source === logFilter);

  container.innerHTML = '';
  if (!filtered.length) {
    const empty = document.createElement('div');
    empty.className = 'hint';
    empty.style.margin = '0';
    empty.textContent = latestLogs.length ? 'Tidak ada log untuk filter ini.' : 'Belum ada log.';
    container.appendChild(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  for (const l of filtered) {
    const row = document.createElement('div');
    row.className = 'log-line';

    const timeEl = document.createElement('span');
    timeEl.className = 'log-time';
    timeEl.textContent = new Date(l.time).toLocaleTimeString('id-ID');

    const srcEl = document.createElement('span');
    srcEl.className = 'log-src ' + (l.source || 'ui');
    srcEl.textContent = `[${l.source || 'ui'}]`;

    const msgEl = document.createElement('span');
    msgEl.className = 'log-msg ' + (l.source === 'error' ? 'error' : '');
    msgEl.textContent = l.text;

    row.append(timeEl, srcEl, msgEl);
    frag.appendChild(row);
  }
  container.appendChild(frag);

  if (autoScrollEnabled) {
    programmaticScroll = true;
    container.scrollTop = container.scrollHeight;
    requestAnimationFrame(() => { programmaticScroll = false; });
    $('btnJumpBottom').hidden = true;
  }
}

function updateAutoScrollBtn() {
  $('btnAutoScroll').textContent = autoScrollEnabled ? 'Auto-scroll: Aktif' : 'Auto-scroll: Dijeda';
}

async function refreshStatus() {
  try {
    const s = await api('/api/status');
    const stateText = LABEL_STATE[s.state] || s.state;

    $('statusText').textContent = stateText;
    $('statusDot').className = 'dot ' + (s.state || '');
    handleStateNotifications(s.state);
    $('pidText').textContent = s.pid ? `PID ${s.pid}` : '';

    $('heroTitle').textContent = stateText;
    $('heroDesc').textContent = HERO_DESC[s.state] || 'Status bot diperbarui.';
    $('btnStart').disabled = s.running;
    $('btnStop').disabled = !s.running;
    $('btnRestart').disabled = !s.running;

    const sum = s.summary || {};
    $('kpiState').textContent = s.state === 'ready' ? 'Aktif' : (s.running ? 'Proses' : 'Mati');
    $('kpiGroups').textContent = sum.groupCount ?? (s.groups ? s.groups.length : 0);
    $('kpiToday').textContent = sum.today ?? 0;
    $('kpiBroadcasts').textContent = sum.activeBroadcasts ?? 0;

    // QR card hanya tampil otomatis saat menunggu scan atau QR tersedia
    const showQr = Boolean(s.qr) || s.state === 'waiting_scan';
    $('qrCard').hidden = !showQr;
    if (s.qr) {
      $('qrImg').src = s.qr;
      $('qrImg').hidden = false;
      $('qrHint').hidden = true;
    } else {
      $('qrImg').hidden = true;
      $('qrHint').hidden = false;
      $('qrHint').textContent = 'Membuat QR Code...';
    }

    latestLogs = Array.isArray(s.logs) ? s.logs : [];
    renderLogs();
  } catch (_) {
    $('statusText').textContent = 'Terputus';
    $('statusDot').className = 'dot error';
    $('pidText').textContent = '';
    $('heroTitle').textContent = 'Dashboard tidak terhubung';
    $('btnStart').disabled = true;
    $('btnStop').disabled = true;
    $('btnRestart').disabled = true;
  }
}

async function botAction(action) {
  try {
    const data = await api('/api/bot/' + action, { method: 'POST' });
    toast(data.message || `Bot ${action} berhasil.`);
  } catch (err) {
    toast(err.message, true);
  }
  refreshStatus();
}

// ---------- Konfigurasi & Picker Grup ----------
function parseGroupIds(raw) {
  return [...new Set(
    String(raw || '')
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
  )];
}

async function loadConfig() {
  try {
    const [c, s] = await Promise.all([
      api('/api/config'),
      api('/api/settings'),
    ]);
    currentPrefix = c.BOT_PREFIX || '!';
    $('cfgPrefix').value = currentPrefix;
    $('cfgOwner').value = c.OWNER_NUMBER;
    $('cfgChrome').value = c.CHROME_PATH;
    $('cfgChromeArgs').value = c.CHROME_ARGS || '';
    $('cfgPort').value = c.UI_PORT;
    $('cfgAutoStart').checked = c.AUTO_START_BOT === true || c.AUTO_START_BOT === 'true';
    $('cfgAutoReconnect').checked = c.AUTO_RECONNECT !== false;
    $('cfgGroupOnly').checked = c.GROUP_ONLY === true || c.GROUP_ONLY === 'true';
    $('cfgUiPin').value = '';
    $('cfgUiPin').placeholder = c.HAS_UI_PIN
      ? 'PIN aktif (kosongkan untuk mempertahankan)'
      : 'Kosongkan bila lokal saja';
    $('cfgClearPin').checked = false;
    $('clearPinWrap').hidden = !c.HAS_UI_PIN;

    $('cfgRules').value = s.rules || '';
    $('cfgTagallAdmin').checked = s.tagallAdminOnly === true;
    $('cfgWelcomeEnabled').checked = s.welcomeEnabled === true;
    $('cfgWelcomeMessage').value = s.welcomeMessage || '';
    $('cfgModeration').checked = s.moderationEnabled === true;
    $('cfgAntiLink').checked = s.antiLinkEnabled === true;
    $('cfgAntiSpam').checked = s.antiSpamEnabled === true;
    $('cfgSpamMax').value = s.antiSpamMax ?? 5;
    $('cfgSpamWindow').value = s.antiSpamWindow ?? 10;
    $('cfgLinkWhitelist').value = s.linkWhitelist || '';
    $('cfgWarnMessage').value = s.moderationWarnMessage || '';
    $('cfgAdminOnly').value = Array.isArray(s.adminOnlyCommands) ? s.adminOnlyCommands.join(', ') : '';
    $('cfgQuietEnabled').checked = s.quietHoursEnabled === true;
    $('cfgQuietStart').value = s.quietStart || '22:00';
    $('cfgQuietEnd').value = s.quietEnd || '07:00';
    $('cfgIgnored').value = s.ignoredNumbers || '';
    $('cfgCmdCooldown').value = s.commandCooldownSeconds ?? 0;
    $('cfgTagallCooldown').value = s.tagallCooldownSeconds ?? 60;
    $('cfgAutoCooldown').value = s.autoReplyCooldownMinutes ?? 0;
    updateNotifyUI();
  } catch (err) {
    toast(err.message, true);
  }
}

// ---------- Perintah ----------
const COMMAND_SCOPE_LABELS = { all: 'Semua chat', private: 'Pribadi', group: 'Grup' };

function renderCommands() {
  const q = $('cmdSearch').value.trim().toLowerCase();
  const tbody = $('cmdBody');
  tbody.innerHTML = '';

  const filtered = commandItems.filter((cmd) => {
    if (!q) return true;
    return cmd.name.toLowerCase().includes(q) ||
      (cmd.description || '').toLowerCase().includes(q) ||
      (cmd.reply || '').toLowerCase().includes(q);
  });

  if (!filtered.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.className = 'hint';
    td.textContent = 'Tidak ada perintah yang cocok.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  filtered.forEach((cmd) => {
    const tr = document.createElement('tr');

    const name = document.createElement('td');
    name.dataset.label = 'Perintah';
    name.innerHTML = `<code>${escapeHtml(currentPrefix + cmd.name)}</code>`;

    const desc = document.createElement('td');
    desc.dataset.label = 'Deskripsi';
    desc.textContent = cmd.description || '-';

    const reply = document.createElement('td');
    reply.dataset.label = 'Balasan';
    reply.className = 'reply-cell';
    reply.textContent = cmd.reply || '(perintah bawaan)';

    const scope = document.createElement('td');
    scope.dataset.label = 'Tampil di';
    scope.textContent = COMMAND_SCOPE_LABELS[cmd.scope] || COMMAND_SCOPE_LABELS.all;

    const status = document.createElement('td');
    status.dataset.label = 'Status';
    if (cmd.builtin) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'bawaan';
      status.appendChild(badge);
    } else {
      const wrap = document.createElement('div');
      wrap.className = 'row';
      wrap.style.gap = '8px';
      const sw = createSwitch(cmd.enabled, async (checked, input) => {
        try {
          const res = await api('/api/commands/' + encodeURIComponent(cmd.name) + '/toggle', {
            method: 'PATCH',
            body: JSON.stringify({ enabled: checked }),
          });
          cmd.enabled = res.enabled;
          toast(res.message);
        } catch (err) {
          input.checked = !checked;
          toast(err.message, true);
        }
      }, `Aktifkan ${cmd.name}`);
      const badge = document.createElement('span');
      badge.className = 'badge custom';
      badge.textContent = 'kustom';
      wrap.append(sw, badge);
      status.appendChild(wrap);
    }

    const action = document.createElement('td');
    action.className = 'cell-actions';
    if (!cmd.builtin) {
      const edit = smallBtn('Edit', 'ghost');
      edit.onclick = () => fillCommandForm(cmd);

      const del = smallBtn('Hapus', 'danger');
      del.onclick = async () => {
        if (!confirm(`Hapus perintah ${currentPrefix}${cmd.name}?`)) return;
        try {
          const res = await api('/api/commands/' + encodeURIComponent(cmd.name), { method: 'DELETE' });
          toast(res.message);
          loadCommands();
        } catch (err) { toast(err.message, true); }
      };

      action.append(edit, del);
    } else {
      const atur = smallBtn('Atur', 'ghost');
      atur.onclick = () => fillScopeForm(cmd);
      action.appendChild(atur);
    }

    tr.append(name, desc, reply, scope, status, action);
    tbody.appendChild(tr);
  });
}

async function loadCommands() {
  try {
    await loadPrefixSilent();
    commandItems = await api('/api/commands');
    renderCommands();
  } catch (err) {
    toast(err.message, true);
  }
}

function fillCommandForm(cmd) {
  $('cmdEditing').value = cmd.name;
  $('cmdFormTitle').textContent = 'Edit Perintah';
  $('cmdName').value = cmd.name;
  $('cmdDesc').value = cmd.description || '';
  $('cmdReply').value = cmd.reply || '';
  $('cmdEnabled').checked = cmd.enabled !== false;
  $('cmdScope').value = cmd.scope || 'all';
  $('cmdCooldown').value = cmd.cooldown || 0;
  $('cmdForm').hidden = false;
  $('cmdForm').scrollIntoView({ behavior: 'smooth' });
}

function resetCommandForm() {
  $('cmdForm').reset();
  $('cmdEditing').value = '';
  $('cmdFormTitle').textContent = 'Perintah Baru';
  $('cmdEnabled').checked = true;
  $('cmdScope').value = 'all';
  $('cmdCooldown').value = 0;
  $('cmdForm').hidden = true;
}

function fillScopeForm(cmd) {
  $('cmdScopeEditing').value = cmd.name;
  $('cmdScopeTitle').textContent = `Atur Tampilan: ${currentPrefix}${cmd.name}`;
  $('cmdScopeSelect').value = cmd.scope || 'all';
  $('cmdForm').hidden = true;
  $('cmdScopeForm').hidden = false;
  $('cmdScopeForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function resetScopeForm() {
  $('cmdScopeForm').reset();
  $('cmdScopeEditing').value = '';
  $('cmdScopeForm').hidden = true;
}

// ---------- Gambar (auto-reply & broadcast) ----------
const imagePickers = {};

function initImagePicker(key, inputId, previewId, nameId, clearId) {
  const state = {
    data: '',
    existing: '',
    removed: false,
    input: $(inputId),
    preview: $(previewId),
    name: $(nameId),
  };
  imagePickers[key] = state;

  state.input.addEventListener('change', () => {
    const file = state.input.files && state.input.files[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/i.test(file.type)) {
      toast('Gunakan gambar JPG, PNG, WEBP, atau GIF.', true);
      state.input.value = '';
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast('Ukuran gambar maksimal 4 MB.', true);
      state.input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      state.data = String(reader.result || '');
      state.removed = false;
      renderImagePicker(key);
    };
    reader.readAsDataURL(file);
  });

  $(clearId).addEventListener('click', () => {
    if (!state.data && !state.existing) return;
    state.data = '';
    state.existing = '';
    state.removed = true;
    state.input.value = '';
    renderImagePicker(key);
  });
}

function renderImagePicker(key) {
  const state = imagePickers[key];
  if (!state) return;
  const src = state.data || (!state.removed && state.existing ? '/api/media/' + encodeURIComponent(state.existing) : '');
  if (src) {
    state.preview.src = src;
    state.preview.hidden = false;
  } else {
    state.preview.removeAttribute('src');
    state.preview.hidden = true;
  }
  state.name.textContent = state.data
    ? 'Gambar baru dipilih'
    : (state.existing && !state.removed ? state.existing : 'Tanpa gambar');
}

function setImagePicker(key, file) {
  const state = imagePickers[key];
  if (!state) return;
  state.data = '';
  state.existing = file || '';
  state.removed = false;
  state.input.value = '';
  renderImagePicker(key);
}

function resetImagePicker(key) {
  setImagePicker(key, '');
}

// Data yang ikut dikirim ke API: unggahan baru, hapus, atau gambar lama.
function imagePayload(key) {
  const state = imagePickers[key];
  if (!state) return {};
  if (state.data) return { imageData: state.data };
  if (state.removed) return { removeImage: true };
  if (state.existing) return { image: state.existing };
  return {};
}

// ---------- Auto-reply ----------
function formatAutoTargetLabel(item) {
  const scope = item.scope || 'all';
  if (scope === 'all') return 'Semua chat';
  if (scope === 'private') return 'Chat pribadi';
  if (scope === 'groups') return 'Semua grup';
  const targets = Array.isArray(item.targets) ? item.targets : [];
  if (!targets.length) return 'Belum dipilih';
  const names = targets.map((t) => {
    if (t === 'private') return 'Pribadi';
    const g = groupItems.find((gr) => gr.id === t);
    return g ? (g.name || t) : t.split('@')[0];
  });
  if (names.length <= 2) return names.join(', ');
  return `${names.slice(0, 2).join(', ')} +${names.length - 2} lainnya`;
}

function formatAutoTargetFull(item) {
  const scope = item.scope || 'all';
  if (scope !== 'selected') return formatAutoTargetLabel(item);
  const targets = Array.isArray(item.targets) ? item.targets : [];
  return targets.map((t) => {
    if (t === 'private') return 'Chat Pribadi';
    const g = groupItems.find((gr) => gr.id === t);
    return g ? `${g.name || t} (${t})` : t;
  }).join('\n');
}

function renderAutoTargetPicker(selectedTargets = []) {
  const box = $('autoTargetPicker');
  box.innerHTML = '';

  const selected = new Set(selectedTargets);
  const knownIds = new Set(['private']);

  const addOption = (val, text) => {
    const label = document.createElement('label');
    label.className = 'picker-chip';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = val;
    cb.checked = selected.has(val);
    cb.addEventListener('change', updateAutoScopeWarning);
    const span = document.createElement('span');
    span.textContent = text;
    label.append(cb, span);
    box.appendChild(label);
  };

  addOption('private', 'Chat Pribadi');
  for (const g of groupItems) {
    knownIds.add(g.id);
    addOption(g.id, g.name || g.id);
  }

  const manualOnly = [...selected].filter((id) => !knownIds.has(id));
  $('autoManualTargets').value = manualOnly.join(',');
}

function collectAutoTargets() {
  const picked = [];
  $('autoTargetPicker').querySelectorAll('input[type="checkbox"]:checked').forEach((cb) => {
    picked.push(cb.value);
  });
  const manual = parseGroupIds($('autoManualTargets').value);
  return [...new Set([...picked, ...manual])];
}

function updateAutoScopeWarning() {
  const box = $('autoScopeWarning');
  const scope = $('autoScope').value;
  const targets = scope === 'selected' ? collectAutoTargets() : [];
  const warnings = [];

  if (globalConfigCache) {
    const groupOnly = globalConfigCache.GROUP_ONLY === true || globalConfigCache.GROUP_ONLY === 'true';
    if (groupOnly && (scope === 'all' || scope === 'private' || targets.includes('private'))) {
      warnings.push('Pengaturan global "Hanya merespons di grup" sedang aktif — Chat Pribadi tidak akan dibalas sebelum opsi itu dimatikan di tab Konfigurasi.');
    }
    const mati = targets
      .filter((t) => t !== 'private')
      .filter((id) => groupItems.some((g) => g.id === id && g.allowed === false));
    if (mati.length) {
      warnings.push(`Bot sedang dimatikan di grup: ${mati.join(', ')}. Aktifkan lewat toggle di tab Group agar auto-reply berjalan.`);
    }
  }

  if (warnings.length) {
    box.textContent = warnings.join(' ');
    box.hidden = false;
  } else {
    box.hidden = true;
  }
}

function updateAutoScopeUI() {
  const scope = $('autoScope').value;
  $('autoTargetsWrap').hidden = scope !== 'selected';
  updateAutoScopeWarning();
}

function renderAuto() {
  const q = $('autoSearch').value.trim().toLowerCase();
  const tbody = $('autoBody');
  tbody.innerHTML = '';

  const filtered = autoItems.filter((item) => {
    if (!q) return true;
    const targetText = formatAutoTargetFull(item).toLowerCase();
    return (item.keyword || '').toLowerCase().includes(q) ||
      (item.reply || '').toLowerCase().includes(q) ||
      targetText.includes(q);
  });

  if (!filtered.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.className = 'hint';
    td.textContent = 'Belum ada auto-reply yang cocok.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  filtered.forEach((item) => {
    const tr = document.createElement('tr');

    const keyword = document.createElement('td');
    keyword.dataset.label = 'Kata kunci';
    keyword.innerHTML = `<code>${escapeHtml(item.keyword)}</code>`;

    const match = document.createElement('td');
    match.dataset.label = 'Cocokkan';
    match.textContent = LABEL_MATCH[item.match] || item.match;

    const target = document.createElement('td');
    target.dataset.label = 'Target';
    const targetBadge = document.createElement('span');
    targetBadge.className = 'badge' + ((item.scope || 'all') !== 'all' ? ' custom' : '');
    targetBadge.textContent = formatAutoTargetLabel(item);
    targetBadge.title = formatAutoTargetFull(item);
    target.appendChild(targetBadge);

    const reply = document.createElement('td');
    reply.dataset.label = 'Balasan';
    reply.className = 'reply-cell';
    reply.textContent = (item.image ? '🖼 ' : '') + (item.reply || (item.image ? 'Gambar' : '-'));

    const status = document.createElement('td');
    status.dataset.label = 'Status';
    status.appendChild(createSwitch(item.enabled !== false, async (checked, input) => {
      try {
        const res = await api('/api/autoreplies/' + encodeURIComponent(item.id) + '/toggle', {
          method: 'PATCH',
          body: JSON.stringify({ enabled: checked }),
        });
        item.enabled = res.enabled;
        toast(res.message);
      } catch (err) {
        input.checked = !checked;
        toast(err.message, true);
      }
    }, `Aktifkan ${item.keyword}`));

    const action = document.createElement('td');
    action.className = 'cell-actions';
    const edit = smallBtn('Edit', 'ghost');
    edit.onclick = () => {
      $('autoEditing').value = item.id || '';
      $('autoFormTitle').textContent = 'Edit Auto-reply';
      $('autoKeyword').value = item.keyword || '';
      $('autoMatch').value = item.match || 'contains';
      $('autoScope').value = item.scope || 'all';
      renderAutoTargetPicker(Array.isArray(item.targets) ? item.targets : []);
      updateAutoScopeUI();
      $('autoReply').value = item.reply || '';
      setImagePicker('auto', item.image);
      $('autoEnabled').checked = item.enabled !== false;
      $('autoForm').hidden = false;
      $('autoForm').scrollIntoView({ behavior: 'smooth' });
    };

    const del = smallBtn('Hapus', 'danger');
    del.onclick = async () => {
      if (!confirm(`Hapus auto-reply "${item.keyword}"?`)) return;
      try {
        const res = await api('/api/autoreplies/' + encodeURIComponent(item.id), { method: 'DELETE' });
        toast(res.message);
        loadAuto();
      } catch (err) { toast(err.message, true); }
    };

    action.append(edit, del);
    tr.append(keyword, match, target, reply, status, action);
    tbody.appendChild(tr);
  });
}

async function loadAuto() {
  try {
    const [items, cfg] = await Promise.all([
      api('/api/autoreplies'),
      api('/api/config').catch(() => null),
      ensureGroups(),
    ]);
    autoItems = items;
    if (cfg) globalConfigCache = cfg;
    renderAuto();
    if (!$('autoForm').hidden) updateAutoScopeWarning();
  } catch (err) {
    toast(err.message, true);
  }
}

function resetAutoForm() {
  $('autoForm').reset();
  $('autoEditing').value = '';
  $('autoFormTitle').textContent = 'Auto-reply Baru';
  $('autoScope').value = 'all';
  renderAutoTargetPicker([]);
  updateAutoScopeUI();
  resetImagePicker('auto');
  $('autoEnabled').checked = true;
  $('autoForm').hidden = true;
}

// ---------- Broadcast ----------
async function ensureGroups() {
  try {
    groupItems = await api('/api/groups');
  } catch (_) {
    groupItems = [];
  }
  return groupItems;
}

function updateBroadcastInput(clearValue = false) {
  const type = $('bcType').value;
  const input = $('bcValue');
  if (clearValue) input.value = '';

  if (type === 'daily') {
    $('bcValueLabel').textContent = 'Jam (WIB)';
    input.type = 'time';
    input.removeAttribute('min');
    input.removeAttribute('max');
    input.placeholder = '08:00';
  } else if (type === 'interval') {
    $('bcValueLabel').textContent = 'Interval (menit, 1–10080)';
    input.type = 'number';
    input.min = '1';
    input.max = '10080';
    input.step = '1';
    input.placeholder = '60';
  } else {
    $('bcValueLabel').textContent = 'Tanggal & jam (WIB)';
    input.type = 'datetime-local';
    input.removeAttribute('min');
    input.removeAttribute('max');
    input.placeholder = '';
  }
}

function labelBroadcast(item) {
  if (item.type === 'daily') return `Harian ${item.value}`;
  if (item.type === 'interval') return `Tiap ${item.value} menit`;
  if (item.type === 'once') return `Sekali ${String(item.value).replace('T', ' ')}`;
  return item.value || '-';
}

function labelTarget(chatId) {
  if (!chatId || chatId === 'all') return 'Semua grup';
  const grup = groupItems.find((g) => g.id === chatId);
  return grup ? grup.name : chatId;
}

function renderBroadcasts() {
  const q = $('bcSearch').value.trim().toLowerCase();
  const tbody = $('broadcastBody');
  tbody.innerHTML = '';

  const filtered = broadcastItems.filter((item) => {
    if (!q) return true;
    return (item.name || '').toLowerCase().includes(q) ||
      (item.message || '').toLowerCase().includes(q) ||
      labelTarget(item.chatId).toLowerCase().includes(q);
  });

  if (!filtered.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'hint';
    td.textContent = 'Belum ada broadcast.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  filtered.forEach((item) => {
    const tr = document.createElement('tr');

    const name = document.createElement('td');
    name.dataset.label = 'Nama';
    name.textContent = (item.name || '-') + (item.image ? ' 🖼' : '');

    const jadwal = document.createElement('td');
    jadwal.dataset.label = 'Jadwal';
    jadwal.textContent = labelBroadcast(item);

    const target = document.createElement('td');
    target.dataset.label = 'Target';
    target.textContent = labelTarget(item.chatId);

    const status = document.createElement('td');
    status.dataset.label = 'Status';
    const statusWrap = document.createElement('div');
    statusWrap.appendChild(createSwitch(item.enabled !== false, async (checked, input) => {
      try {
        const res = await api('/api/broadcasts/' + encodeURIComponent(item.id) + '/toggle', {
          method: 'PATCH',
          body: JSON.stringify({ enabled: checked }),
        });
        item.enabled = res.enabled;
        toast(res.message);
      } catch (err) {
        input.checked = !checked;
        toast(err.message, true);
      }
    }, `Aktifkan ${item.name}`));
    if (item.lastRun) {
      const small = document.createElement('div');
      small.className = 'hint';
      small.style.marginTop = '4px';
      small.textContent = 'Terakhir: ' + new Date(item.lastRun).toLocaleString('id-ID');
      statusWrap.appendChild(small);
    }
    status.appendChild(statusWrap);

    const action = document.createElement('td');
    action.className = 'cell-actions';
    const edit = smallBtn('Edit', 'ghost');
    edit.onclick = () => fillBroadcastForm(item);

    const send = smallBtn('Kirim', 'info');
    send.onclick = async () => {
      try {
        const res = await api('/api/broadcasts/' + encodeURIComponent(item.id) + '/test', { method: 'POST' });
        toast(res.message);
      } catch (err) { toast(err.message, true); }
    };

    const del = smallBtn('Hapus', 'danger');
    del.onclick = async () => {
      if (!confirm(`Hapus broadcast "${item.name}"?`)) return;
      try {
        const res = await api('/api/broadcasts/' + encodeURIComponent(item.id), { method: 'DELETE' });
        toast(res.message);
        loadBroadcasts();
      } catch (err) { toast(err.message, true); }
    };

    action.append(edit, send, del);
    tr.append(name, jadwal, target, status, action);
    tbody.appendChild(tr);
  });
}

async function loadBroadcasts() {
  try {
    await ensureGroups();
    broadcastItems = await api('/api/broadcasts');
    const select = $('bcTarget');
    const selected = select.value;
    select.innerHTML = '<option value="all">Semua grup yang diizinkan</option>';
    groupItems.forEach((g) => {
      const option = document.createElement('option');
      option.value = g.id;
      option.textContent = g.name || g.id;
      select.appendChild(option);
    });
    select.value = [...select.options].some((o) => o.value === selected) ? selected : 'all';
    renderBroadcasts();
  } catch (err) {
    toast(err.message, true);
  }
}

function fillBroadcastForm(item) {
  $('bcEditing').value = item.id || '';
  $('broadcastFormTitle').textContent = 'Edit Broadcast';
  $('bcName').value = item.name || '';
  const targetId = item.chatId || 'all';
  const select = $('bcTarget');
  if (targetId !== 'all' && ![...select.options].some((o) => o.value === targetId)) {
    const option = document.createElement('option');
    option.value = targetId;
    option.textContent = `${targetId.split('@')[0]} (grup tidak terdeteksi)`;
    select.appendChild(option);
  }
  select.value = targetId;
  $('bcType').value = item.type || 'daily';
  updateBroadcastInput(false);
  const original = String(item.value || '').replace(' ', 'T');
  $('bcOriginalValue').value = item.type === 'once' ? original : '';
  let val = original;
  if (item.type === 'once') {
    // datetime-local tidak menerima detik/timezone: tampilkan HH:mm, simpan aslinya.
    const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?$/.exec(original);
    val = match ? match[1] : original;
  }
  $('bcValue').value = val;
  $('bcMessage').value = item.message || '';
  setImagePicker('bc', item.image);
  $('bcEnabled').checked = item.enabled !== false;
  $('broadcastForm').hidden = false;
  $('broadcastForm').scrollIntoView({ behavior: 'smooth' });
}

function resetBroadcastForm() {
  $('broadcastForm').reset();
  $('bcEditing').value = '';
  $('bcOriginalValue').value = '';
  $('broadcastFormTitle').textContent = 'Broadcast Baru';
  resetImagePicker('bc');
  $('bcEnabled').checked = true;
  updateBroadcastInput(true);
  $('broadcastForm').hidden = true;
}

// ---------- Group ----------
function groupBase(id) {
  return '/api/groups/' + encodeURIComponent(id);
}

function emptyRow(tbody, columns, text) {
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = columns;
  td.className = 'hint';
  td.textContent = text;
  tr.appendChild(td);
  tbody.appendChild(tr);
}

function renderGroupsList() {
  const q = $('grpSearch').value.trim().toLowerCase();
  const box = $('grpDetected');
  box.innerHTML = '';

  const filtered = groupItems.filter((g) => {
    if (!q) return true;
    return (g.name || '').toLowerCase().includes(q) || g.id.toLowerCase().includes(q);
  });

  if (!filtered.length) {
    box.innerHTML = `<div class="hint" style="margin:0">${groupItems.length ? 'Tidak ada grup yang cocok.' : 'Belum ada grup terdeteksi. Pastikan bot aktif.'}</div>`;
    return;
  }

  filtered.forEach((g) => {
    const item = document.createElement('div');
    item.className = 'group-item';
    const info = document.createElement('div');
    const status = g.allowed === false ? 'Bot mati' : 'Bot aktif';
    info.innerHTML = `<div class="name">${escapeHtml(g.name || g.id)} · ${g.participants || 0} anggota</div><code class="id">${escapeHtml(g.id)}</code>`;
    const badge = document.createElement('span');
    badge.className = 'badge' + (g.allowed === false ? '' : ' custom');
    badge.textContent = status;
    const pilih = smallBtn('Atur', 'ghost');
    pilih.onclick = () => selectGroup(g.id);
    item.append(info, badge, pilih);
    box.appendChild(item);
  });
}

async function selectGroup(id) {
  $('grpId').value = id;
  await loadGroupDetail();
  $('groupDetail').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function loadGroups() {
  await loadGroupDetail(true);
  renderGroupsList();
}

async function loadGroupDetail(keepSelection = false) {
  const id = $('grpId').value.trim();
  await ensureGroups();
  if (!id || (keepSelection && !groupItems.some((g) => g.id === id))) {
    $('groupDetail').hidden = true;
    currentGroupPrefix = currentPrefix;
    return null;
  }

  const grup = groupItems.find((g) => g.id === id) || {
    id,
    name: '',
    participants: 0,
    allowed: true,
    settings: {},
    commands: [],
    autoReplies: [],
  };
  const settings = grup.settings || {};
  // Nama perintah grup harus memakai prefix grup ini, bukan prefix global.
  currentGroupPrefix = String(settings.prefix || '').trim() || currentPrefix;
  $('grpDetailTitle').textContent = grup.name || 'Grup Baru';
  $('grpInfo').textContent = `${grup.id} · ${grup.participants || 0} anggota`;
  $('grpAllowed').checked = grup.allowed !== false;
  $('grpAllowedBadge').textContent = grup.allowed === false ? 'Bot mati di grup ini' : 'Bot aktif di grup ini';
  $('grpAllowedBadge').className = 'badge' + (grup.allowed === false ? '' : ' custom');
  $('grpPrefix').value = settings.prefix || '';
  $('grpRules').value = settings.rules || '';
  const tagall = settings.tagallAdminOnly;
  $('grpTagallAdmin').value = typeof tagall === 'boolean' ? String(tagall) : '';
  const welcome = settings.welcomeEnabled;
  $('grpWelcomeEnabled').value = typeof welcome === 'boolean' ? String(welcome) : '';
  $('grpWelcomeMessage').value = settings.welcomeMessage || '';
  $('grpModeration').value = typeof settings.moderationEnabled === 'boolean' ? String(settings.moderationEnabled) : '';
  $('grpAntiLink').value = typeof settings.antiLinkEnabled === 'boolean' ? String(settings.antiLinkEnabled) : '';
  $('grpAntiSpam').value = typeof settings.antiSpamEnabled === 'boolean' ? String(settings.antiSpamEnabled) : '';
  $('grpAdminOnly').value = Array.isArray(settings.adminOnlyCommands) ? settings.adminOnlyCommands.join(', ') : '';
  resetGrpCmdForm();
  resetGrpAutoForm();
  renderGrpCommands(grup.commands || []);
  renderGrpAuto(grup.autoReplies || []);
  $('groupDetail').hidden = false;
  return settings;
}

function renderGrpCommands(items) {
  const tbody = $('grpCmdBody');
  tbody.innerHTML = '';
  if (!items.length) return emptyRow(tbody, 5, 'Belum ada perintah khusus grup ini.');

  items.forEach((item) => {
    const tr = document.createElement('tr');
    const name = document.createElement('td');
    name.dataset.label = 'Perintah';
    name.innerHTML = `<code>${escapeHtml(currentGroupPrefix + item.name)}</code>`;
    const desc = document.createElement('td');
    desc.dataset.label = 'Deskripsi';
    desc.textContent = item.description || '-';
    const reply = document.createElement('td');
    reply.dataset.label = 'Balasan';
    reply.className = 'reply-cell';
    reply.textContent = item.reply || '';
    const status = document.createElement('td');
    status.dataset.label = 'Status';
    status.appendChild(createSwitch(item.enabled !== false, async (checked, input) => {
      try {
        await api(`${groupBase($('grpId').value.trim())}/commands/${encodeURIComponent(item.name)}/toggle`, {
          method: 'PATCH',
          body: JSON.stringify({ enabled: checked }),
        });
        item.enabled = checked;
        toast(checked ? 'Perintah grup diaktifkan.' : 'Perintah grup dimatikan.');
      } catch (err) {
        input.checked = !checked;
        toast(err.message, true);
      }
    }, `Aktifkan ${item.name}`));
    const action = document.createElement('td');
    action.className = 'cell-actions';
    const edit = smallBtn('Edit', 'ghost');
    edit.onclick = () => {
      $('grpCmdEditing').value = item.name;
      $('grpCmdName').value = item.name;
      $('grpCmdDesc').value = item.description || '';
      $('grpCmdReply').value = item.reply || '';
      $('grpCmdEnabled').checked = item.enabled !== false;
      $('grpCmdForm').hidden = false;
      $('grpCmdForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    const del = smallBtn('Hapus', 'danger');
    del.onclick = async () => {
      if (!confirm(`Hapus perintah ${currentGroupPrefix}${item.name} dari grup ini?`)) return;
      try {
        const res = await api(`${groupBase($('grpId').value.trim())}/commands/${encodeURIComponent(item.name)}`, { method: 'DELETE' });
        toast(res.message);
        loadGroupDetail();
      } catch (err) { toast(err.message, true); }
    };
    action.append(edit, del);
    tr.append(name, desc, reply, status, action);
    tbody.appendChild(tr);
  });
}

function resetGrpCmdForm() {
  $('grpCmdForm').reset();
  $('grpCmdEditing').value = '';
  $('grpCmdEnabled').checked = true;
  $('grpCmdForm').hidden = true;
}

function renderGrpAuto(items) {
  const tbody = $('grpAutoBody');
  tbody.innerHTML = '';
  if (!items.length) return emptyRow(tbody, 5, 'Belum ada auto-reply khusus grup ini.');

  items.forEach((item) => {
    const tr = document.createElement('tr');
    const keyword = document.createElement('td');
    keyword.dataset.label = 'Kata kunci';
    keyword.innerHTML = `<code>${escapeHtml(item.keyword)}</code>`;
    const match = document.createElement('td');
    match.dataset.label = 'Cocokkan';
    match.textContent = LABEL_MATCH[item.match] || item.match;
    const reply = document.createElement('td');
    reply.dataset.label = 'Balasan';
    reply.className = 'reply-cell';
    reply.textContent = (item.image ? '🖼 ' : '') + (item.reply || (item.image ? 'Gambar' : ''));
    const status = document.createElement('td');
    status.dataset.label = 'Status';
    status.appendChild(createSwitch(item.enabled !== false, async (checked, input) => {
      try {
        await api(`${groupBase($('grpId').value.trim())}/autoreplies/${encodeURIComponent(item.id)}/toggle`, {
          method: 'PATCH',
          body: JSON.stringify({ enabled: checked }),
        });
        item.enabled = checked;
        toast(checked ? 'Auto-reply grup diaktifkan.' : 'Auto-reply grup dimatikan.');
      } catch (err) {
        input.checked = !checked;
        toast(err.message, true);
      }
    }, `Aktifkan ${item.keyword}`));
    const action = document.createElement('td');
    action.className = 'cell-actions';
    const edit = smallBtn('Edit', 'ghost');
    edit.onclick = () => {
      $('grpAutoEditing').value = item.id || '';
      $('grpAutoKeyword').value = item.keyword || '';
      $('grpAutoMatch').value = item.match || 'contains';
      $('grpAutoReply').value = item.reply || '';
      setImagePicker('grpAuto', item.image);
      $('grpAutoEnabled').checked = item.enabled !== false;
      $('grpAutoForm').hidden = false;
      $('grpAutoForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    const del = smallBtn('Hapus', 'danger');
    del.onclick = async () => {
      if (!confirm(`Hapus auto-reply "${item.keyword}" dari grup ini?`)) return;
      try {
        const res = await api(`${groupBase($('grpId').value.trim())}/autoreplies/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
        toast(res.message);
        loadGroupDetail();
      } catch (err) { toast(err.message, true); }
    };
    action.append(edit, del);
    tr.append(keyword, match, reply, status, action);
    tbody.appendChild(tr);
  });
}

function resetGrpAutoForm() {
  $('grpAutoForm').reset();
  $('grpAutoEditing').value = '';
  resetImagePicker('grpAuto');
  $('grpAutoEnabled').checked = true;
  $('grpAutoForm').hidden = true;
}

// ---------- Statistik ----------
function renderGroupStats(items, names) {
  const tbody = $('groupStatBody');
  tbody.innerHTML = '';
  if (!items.length) return emptyRow(tbody, 3, 'Belum ada aktivitas grup.');

  items.forEach((item) => {
    const tr = document.createElement('tr');
    const grup = document.createElement('td');
    grup.dataset.label = 'Grup';
    grup.textContent = names[item.id] || item.id;
    const pesan = document.createElement('td');
    pesan.dataset.label = 'Pesan';
    pesan.textContent = item.messages || 0;
    const anggota = document.createElement('td');
    anggota.dataset.label = 'Anggota aktif';
    anggota.textContent = item.senders || 0;
    tr.append(grup, pesan, anggota);
    tbody.appendChild(tr);
  });
}

function renderCommandStats(items) {
  const tbody = $('cmdStatBody');
  tbody.innerHTML = '';
  if (!items.length) return emptyRow(tbody, 2, 'Belum ada perintah yang tercatat.');

  items.forEach(([name, count]) => {
    const tr = document.createElement('tr');
    const cmd = document.createElement('td');
    cmd.dataset.label = 'Perintah';
    cmd.innerHTML = `<code>${escapeHtml(currentPrefix + name)}</code>`;
    const jumlah = document.createElement('td');
    jumlah.dataset.label = 'Jumlah';
    jumlah.textContent = count;
    tr.append(cmd, jumlah);
    tbody.appendChild(tr);
  });
}

function renderModerationLog(items) {
  const tbody = $('modLogBody');
  tbody.innerHTML = '';
  if (!items.length) return emptyRow(tbody, 5, 'Belum ada pesan yang dimoderasi.');

  items.slice().reverse().forEach((entry) => {
    const tr = document.createElement('tr');
    const waktu = document.createElement('td');
    waktu.dataset.label = 'Waktu';
    waktu.textContent = new Date(entry.at).toLocaleString('id-ID');
    const grup = document.createElement('td');
    grup.dataset.label = 'Grup';
    grup.textContent = entry.chatName || entry.chatId;
    const pelaku = document.createElement('td');
    pelaku.dataset.label = 'Pelaku';
    pelaku.textContent = entry.sender || '-';
    const alasan = document.createElement('td');
    alasan.dataset.label = 'Alasan';
    alasan.textContent = entry.reason || '-';
    const pesan = document.createElement('td');
    pesan.dataset.label = 'Pesan';
    pesan.className = 'reply-cell';
    pesan.textContent = entry.text || '(media)';
    tr.append(waktu, grup, pelaku, alasan, pesan);
    tbody.appendChild(tr);
  });
}

async function loadModerationLog() {
  try {
    renderModerationLog(await api('/api/moderation-log'));
  } catch (err) {
    toast(err.message, true);
  }
}

async function loadStats() {
  try {
    const s = await api('/api/stats');
    $('statTotal').textContent = s.total || 0;
    $('statToday').textContent = s.today || 0;
    $('statGroups').textContent = s.groups || 0;
    $('statSenders').textContent = s.totalSenders ?? (s.senders || []).length;

    const chart = $('chart');
    chart.innerHTML = '';
    if (!s.days || !s.days.length) {
      const empty = document.createElement('p');
      empty.className = 'hint';
      empty.textContent = 'Belum ada pesan tercatat.';
      chart.appendChild(empty);
    } else {
      const max = Math.max(...s.days.map((d) => d.count), 1);
      const last = s.days[s.days.length - 1];

      s.days.forEach((d, idx) => {
        const item = document.createElement('div');
        item.className = 'bar-item' + (idx === s.days.length - 1 ? ' selected' : '');
        const track = document.createElement('div');
        track.className = 'bar-track';
        const bar = document.createElement('div');
        bar.className = 'bar';
        bar.style.height = Math.max(3, (d.count / max) * 100) + '%';
        bar.title = `${d.date}: ${d.count} pesan`;
        track.appendChild(bar);
        const label = document.createElement('span');
        label.className = 'bar-label';
        label.textContent = d.date.slice(5);
        const value = document.createElement('span');
        value.className = 'bar-value';
        value.textContent = d.count;
        item.append(track, label, value);

        const selectBar = () => {
          chart.querySelectorAll('.bar-item').forEach((b) => b.classList.remove('selected'));
          item.classList.add('selected');
        };
        item.addEventListener('click', selectBar);
        item.addEventListener('mouseenter', selectBar);
        chart.appendChild(item);
      });
    }

    const tbody = $('topSenders');
    const names = s.senderNames || {};
    tbody.innerHTML = '';
    if (!s.senders || !s.senders.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 2;
      td.className = 'hint';
      td.textContent = 'Belum ada pengirim tercatat.';
      tr.appendChild(td);
      tbody.appendChild(tr);
    } else {
      s.senders.forEach(([id, count]) => {
        const tr = document.createElement('tr');
        const sender = document.createElement('td');
        const displayName = names[id];
        if (displayName) {
          const n = document.createElement('div');
          n.className = 'sender-name';
          n.textContent = displayName;
          const raw = document.createElement('div');
          raw.className = 'sender-id';
          raw.textContent = id;
          sender.append(n, raw);
        } else {
          sender.textContent = id;
        }
        const jumlah = document.createElement('td');
        jumlah.textContent = count;
        tr.append(sender, jumlah);
        tbody.appendChild(tr);
      });
    }

    const events = s.events || {};
    renderGroupStats(s.groupsTop || [], s.groupNames || {});
    renderCommandStats(s.topCommands || []);
    loadModerationLog();
  } catch (err) {
    toast(err.message, true);
  }
}

// ---------- Backup & Restore ----------
async function downloadBackup() {
  try {
    const data = await api('/api/backup');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-bot-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Backup berhasil diunduh.');
  } catch (err) {
    toast(err.message, true);
  }
}

async function handleRestoreFile(event) {
  const file = event.target.files[0];
  restorePayload = null;
  if (!file) return;
  try {
    restorePayload = JSON.parse(await file.text());
    if (!restorePayload || !restorePayload.data) throw new Error('Format backup tidak valid.');
    const arrayItems = Object.values(restorePayload.data).filter(Array.isArray).reduce((a, b) => a + b.length, 0);
    const sections = Object.keys(restorePayload.data).length;
    $('restoreInfo').textContent = `File "${file.name}" siap dipulihkan (${sections} bagian, ${arrayItems} entri daftar). Klik Pulihkan untuk menerapkannya.`;
    $('restoreInfo').hidden = false;
    $('btnRestoreBackup').disabled = false;
  } catch (err) {
    $('restoreInfo').textContent = `Gagal membaca file: ${err.message}`;
    $('restoreInfo').hidden = false;
    toast(err.message, true);
  } finally {
    event.target.value = '';
  }
}

async function restoreBackup() {
  if (!restorePayload || !confirm('Timpa data saat ini dengan isi backup ini?')) return;
  try {
    const res = await api('/api/restore', {
      method: 'POST',
      body: JSON.stringify(restorePayload),
    });
    toast(res.message);
    $('btnRestoreBackup').disabled = true;
    $('restoreInfo').textContent = 'Restore selesai. Klik Restart pada tab Dashboard jika ada perubahan konfigurasi.';
    restorePayload = null;
  } catch (err) { toast(err.message, true); }
}

async function deleteGlobalConfig() {
  const jawab = prompt(
    'Hapus konfigurasi GLOBAL?\n\nYang dihapus: pengaturan global, semua perintah kustom, auto-reply global, dan semua jadwal broadcast.\nStatistik dan pengaturan per grup TIDAK dihapus.\n\nKetik HAPUS untuk melanjutkan:'
  );
  if (jawab === null) return;
  if (String(jawab).trim().toUpperCase() !== 'HAPUS') {
    toast('Konfirmasi dibatalkan.', true);
    return;
  }
  try {
    const res = await api('/api/reset-config', {
      method: 'POST',
      body: JSON.stringify({ confirm: 'HAPUS' }),
    });
    toast(res.message);
    await loadConfig();
    loadCommands();
    loadAuto();
    loadBroadcasts();
  } catch (err) {
    toast(err.message, true);
  }
}

// ---------- Event Listeners ----------
$('authForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('authErr').hidden = true;
  try {
    await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ pin: $('authPin').value }),
    });
    startApp(true);
  } catch (err) {
    $('authErr').textContent = err.message;
    $('authErr').hidden = false;
  }
});

$('btnLogout').onclick = async () => {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch (_) {}
  initAuth();
};

document.querySelectorAll('.nav-item[data-tab], .bnav-item[data-tab], .sheet-btn[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Sheet "Lainnya": isi daftar tab sekunder saat sheet dibuka
function populateMoreSheet() {
  const grid = $('moreGrid');
  if (!grid || grid.children.length) return;
  const extraTabs = [
    { tab: 'group', label: 'Grup', sub: 'Izin bot & pengaturan per grup', icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>' },
    { tab: 'config', label: 'Pengaturan', sub: 'Prefix, PIN, jam tenang, moderasi', icon: '<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>' },
    { tab: 'backup', label: 'Backup & Aplikasi', sub: 'Unduh, pulihkan & pasang PWA', icon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>' },
  ];
  extraTabs.forEach(({ tab, label, sub, icon }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sheet-btn';
    btn.dataset.tab = tab;
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${icon}</svg><span>${label}</span><small>${sub}</small>`;
    btn.addEventListener('click', () => switchTab(tab));
    grid.appendChild(btn);
  });
}

$('btnMoreNav').addEventListener('click', () => { populateMoreSheet(); $('moreSheet').hidden = false; });
$('btnCloseMore').addEventListener('click', () => { $('moreSheet').hidden = true; });
$('moreSheet').addEventListener('click', (event) => {
  if (event.target === $('moreSheet')) $('moreSheet').hidden = true;
});

$('btnStart').onclick = () => botAction('start');
$('btnStop').onclick = () => botAction('stop');
$('btnRestart').onclick = () => botAction('restart');

$('logFilters').addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-filter]');
  if (!btn) return;
  logFilter = btn.dataset.filter;
  $('logFilters').querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
  renderLogs();
});

$('btnAutoScroll').addEventListener('click', () => {
  autoScrollEnabled = !autoScrollEnabled;
  updateAutoScrollBtn();
  if (autoScrollEnabled) {
    const logs = $('logs');
    programmaticScroll = true;
    logs.scrollTop = logs.scrollHeight;
    requestAnimationFrame(() => { programmaticScroll = false; });
    $('btnJumpBottom').hidden = true;
  }
});

$('logs').addEventListener('scroll', () => {
  const logs = $('logs');
  const nearBottom = logs.scrollHeight - logs.clientHeight - logs.scrollTop < 40;
  $('btnJumpBottom').hidden = nearBottom;
  if (programmaticScroll) return;
  // Menggulir ke atas oleh pengguna menjeda auto-scroll agar log lama bisa dibaca.
  autoScrollEnabled = nearBottom;
  updateAutoScrollBtn();
});

$('btnJumpBottom').addEventListener('click', () => {
  const logs = $('logs');
  programmaticScroll = true;
  logs.scrollTop = logs.scrollHeight;
  requestAnimationFrame(() => { programmaticScroll = false; });
  autoScrollEnabled = true;
  updateAutoScrollBtn();
  $('btnJumpBottom').hidden = true;
});

$('btnCopyLogs').addEventListener('click', async () => {
  const text = $('logs').innerText || '';
  try {
    await navigator.clipboard.writeText(text);
    toast('Log disalin ke clipboard.');
  } catch (_) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast('Log disalin ke clipboard.');
  }
});

$('configForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = {
    BOT_PREFIX: $('cfgPrefix').value.trim(),
    OWNER_NUMBER: $('cfgOwner').value.trim(),
    CHROME_PATH: $('cfgChrome').value.trim(),
    CHROME_ARGS: $('cfgChromeArgs').value.trim(),
    UI_PORT: $('cfgPort').value.trim(),
    AUTO_START_BOT: $('cfgAutoStart').checked,
    AUTO_RECONNECT: $('cfgAutoReconnect').checked,
    GROUP_ONLY: $('cfgGroupOnly').checked,
    UI_PIN: $('cfgUiPin').value,
    CLEAR_UI_PIN: $('cfgClearPin').checked,
  };
  try {
    const res = await api('/api/config', { method: 'POST', body: JSON.stringify(payload) });
    if (res.pinChanged) {
      toast('PIN berhasil diubah. Silakan masuk dengan PIN baru.');
      showAuthGate({ authRequired: true });
      return;
    }
    await api('/api/settings', {
      method: 'POST',
      body: JSON.stringify({
        rules: $('cfgRules').value,
        tagallAdminOnly: $('cfgTagallAdmin').checked,
        welcomeEnabled: $('cfgWelcomeEnabled').checked,
        welcomeMessage: $('cfgWelcomeMessage').value,
        moderationEnabled: $('cfgModeration').checked,
        antiLinkEnabled: $('cfgAntiLink').checked,
        antiSpamEnabled: $('cfgAntiSpam').checked,
        antiSpamMax: $('cfgSpamMax').value,
        antiSpamWindow: $('cfgSpamWindow').value,
        linkWhitelist: $('cfgLinkWhitelist').value.trim(),
        moderationWarnMessage: $('cfgWarnMessage').value,
        adminOnlyCommands: $('cfgAdminOnly').value,
        quietHoursEnabled: $('cfgQuietEnabled').checked,
        quietStart: $('cfgQuietStart').value,
        quietEnd: $('cfgQuietEnd').value,
        ignoredNumbers: $('cfgIgnored').value,
        commandCooldownSeconds: $('cfgCmdCooldown').value,
        tagallCooldownSeconds: $('cfgTagallCooldown').value,
        autoReplyCooldownMinutes: $('cfgAutoCooldown').value,
      }),
    });
    toast(res.message);
    await loadConfig();
    const auth = await api('/api/auth/status');
    $('btnLogout').hidden = !auth.authRequired;
  } catch (err) { toast(err.message, true); }
});

initVariableChips('cmdVarChips', 'cmdReply');
initVariableChips('autoVarChips', 'autoReply');

$('cmdSearch').addEventListener('input', renderCommands);
$('btnShowForm').onclick = () => {
  resetCommandForm();
  $('cmdForm').hidden = false;
  $('cmdName').focus();
};
$('btnCancelForm').onclick = resetCommandForm;

$('cmdForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = {
    name: $('cmdName').value.trim(),
    description: $('cmdDesc').value.trim(),
    reply: $('cmdReply').value.trim(),
    enabled: $('cmdEnabled').checked,
    scope: $('cmdScope').value,
    cooldown: $('cmdCooldown').value,
  };
  const editing = $('cmdEditing').value;

  try {
    const res = await api(editing ? '/api/commands/' + encodeURIComponent(editing) : '/api/commands', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    toast(res.message);
    resetCommandForm();
    loadCommands();
  } catch (err) { toast(err.message, true); }
});

// Form edit khusus untuk preset perintah bawaan (tanpa mengubah balasannya).
$('btnCmdScopeCancel').onclick = resetScopeForm;
$('cmdScopeForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const nama = $('cmdScopeEditing').value;
  try {
    const res = await api('/api/command-scopes/' + encodeURIComponent(nama), {
      method: 'PUT',
      body: JSON.stringify({ scope: $('cmdScopeSelect').value }),
    });
    toast(res.message);
    resetScopeForm();
    loadCommands();
  } catch (err) { toast(err.message, true); }
});

// ---------- Balas AI ----------
function renderAi(cfg) {
  aiConfig = cfg;
  $('aiEnabled').checked = Boolean(cfg.enabled);
  $('aiScope').value = cfg.scope || 'private';
  $('aiBaseUrl').value = cfg.baseUrl || '';
  $('aiModel').value = cfg.model || '';
  $('aiSystemPrompt').value = cfg.systemPrompt || '';
  $('aiDailyLimit').value = cfg.dailyLimit ?? 0;
  $('aiApiKey').value = '';

  const badge = $('aiStatusBadge');
  badge.textContent = cfg.enabled ? 'Aktif' : 'Nonaktif';
  badge.className = 'badge' + (cfg.enabled ? ' custom' : '');
  $('aiKeyHint').textContent = cfg.hasApiKey
    ? 'API key sudah tersimpan. Kosongkan kolom untuk mempertahankannya. Kunci tidak ikut backup.'
    : 'API key belum diatur. Kunci disimpan lokal di data/ai-config.json dan tidak ikut backup.';
}

async function loadAi() {
  try {
    renderAi(await api('/api/ai'));
  } catch (err) { toast(err.message, true); }
}

$('aiForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = {
    enabled: $('aiEnabled').checked,
    scope: $('aiScope').value,
    baseUrl: $('aiBaseUrl').value.trim(),
    model: $('aiModel').value.trim(),
    systemPrompt: $('aiSystemPrompt').value.trim(),
    dailyLimit: $('aiDailyLimit').value,
    apiKey: $('aiApiKey').value.trim(),
  };
  try {
    const res = await api('/api/ai', { method: 'POST', body: JSON.stringify(payload) });
    toast(res.message);
    renderAi(res.config);
  } catch (err) { toast(err.message, true); }
});

$('btnAiTest').onclick = async () => {
  const box = $('aiTestResult');
  const btn = $('btnAiTest');
  btn.disabled = true;
  box.hidden = false;
  box.textContent = 'Menghubungi AI...';
  try {
    const res = await api('/api/ai/test', { method: 'POST', body: JSON.stringify({}) });
    box.textContent = res.reply;
  } catch (err) {
    box.textContent = err.message;
  } finally {
    btn.disabled = false;
  }
};

$('autoSearch').addEventListener('input', renderAuto);
$('autoScope').addEventListener('change', updateAutoScopeUI);
$('autoManualTargets').addEventListener('input', updateAutoScopeWarning);
$('btnAutoPickAll').addEventListener('click', () => {
  $('autoTargetPicker').querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = true; });
  updateAutoScopeWarning();
});
$('btnAutoPickClear').addEventListener('click', () => {
  $('autoTargetPicker').querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = false; });
  $('autoManualTargets').value = '';
  updateAutoScopeWarning();
});
$('btnShowAutoForm').onclick = async () => {
  await Promise.all([
    ensureGroups(),
    api('/api/config').then((c) => { globalConfigCache = c; }).catch(() => {}),
  ]);
  resetAutoForm();
  $('autoForm').hidden = false;
  $('autoKeyword').focus();
};
$('btnCancelAuto').onclick = resetAutoForm;

$('autoForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const scope = $('autoScope').value;
  const targets = scope === 'selected' ? collectAutoTargets() : [];
  const payload = {
    keyword: $('autoKeyword').value.trim(),
    match: $('autoMatch').value,
    scope,
    targets,
    reply: $('autoReply').value.trim(),
    enabled: $('autoEnabled').checked,
    ...imagePayload('auto'),
  };
  const editing = $('autoEditing').value;

  try {
    const res = await api(editing ? '/api/autoreplies/' + encodeURIComponent(editing) : '/api/autoreplies', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    toast(res.message);
    resetAutoForm();
    loadAuto();
  } catch (err) { toast(err.message, true); }
});

$('bcSearch').addEventListener('input', renderBroadcasts);
$('bcType').addEventListener('change', () => updateBroadcastInput(true));
$('btnShowBroadcastForm').onclick = () => {
  resetBroadcastForm();
  $('broadcastForm').hidden = false;
  $('bcName').focus();
};
$('btnCancelBroadcast').onclick = resetBroadcastForm;

$('broadcastForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  let value = $('bcValue').value.trim();
  const original = $('bcOriginalValue').value;
  if ($('bcType').value === 'once' && original) {
    const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?$/.exec(original);
    // Jika pengguna tidak mengubah jam yang ditampilkan, pertahankan detik/timezone asli.
    if (match && value === match[1]) value = original;
  }
  const payload = {
    name: $('bcName').value.trim(),
    chatId: $('bcTarget').value,
    type: $('bcType').value,
    value,
    message: $('bcMessage').value.trim(),
    enabled: $('bcEnabled').checked,
    ...imagePayload('bc'),
  };
  const editing = $('bcEditing').value;
  try {
    const res = await api(editing ? '/api/broadcasts/' + encodeURIComponent(editing) : '/api/broadcasts', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    toast(res.message);
    resetBroadcastForm();
    loadBroadcasts();
  } catch (err) { toast(err.message, true); }
});

$('grpSearch').addEventListener('input', renderGroupsList);
$('btnRefreshGroups').onclick = () => loadGroups();

$('grpAllowed').addEventListener('change', async (event) => {
  const id = $('grpId').value.trim();
  const checked = event.target.checked;
  if (!id) return;
  try {
    await api(groupBase(id), {
      method: 'PUT',
      body: JSON.stringify({ enabled: checked }),
    });
    toast(checked ? 'Bot diizinkan di grup ini.' : 'Bot dimatikan di grup ini.');
    await loadGroups();
  } catch (err) {
    event.target.checked = !checked;
    toast(err.message, true);
  }
});

$('groupForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = $('grpId').value.trim();
  if (!id) return toast('Pilih grup terlebih dahulu.', true);
  try {
    const res = await api(groupBase(id), {
      method: 'PUT',
      body: JSON.stringify({
        prefix: $('grpPrefix').value.trim(),
        rules: $('grpRules').value,
        tagallAdminOnly: $('grpTagallAdmin').value === '' ? null : $('grpTagallAdmin').value === 'true',
        welcomeEnabled: $('grpWelcomeEnabled').value === '' ? null : $('grpWelcomeEnabled').value === 'true',
        welcomeMessage: $('grpWelcomeMessage').value,
        moderationEnabled: $('grpModeration').value === '' ? null : $('grpModeration').value === 'true',
        antiLinkEnabled: $('grpAntiLink').value === '' ? null : $('grpAntiLink').value === 'true',
        antiSpamEnabled: $('grpAntiSpam').value === '' ? null : $('grpAntiSpam').value === 'true',
        adminOnlyCommands: $('grpAdminOnly').value.trim(),
      }),
    });
    toast(res.message);
    loadGroups();
  } catch (err) { toast(err.message, true); }
});

$('btnResetGroup').onclick = async () => {
  const id = $('grpId').value.trim();
  if (!id || !confirm(`Hapus pengaturan khusus grup ${id} dan kembali ke global?`)) return;
  try {
    const res = await api(groupBase(id), { method: 'DELETE' });
    toast(res.message);
    loadGroups();
  } catch (err) { toast(err.message, true); }
};

$('btnGrpCmdShow').onclick = () => {
  resetGrpCmdForm();
  $('grpCmdForm').hidden = false;
  $('grpCmdName').focus();
};
$('btnGrpCmdCancel').onclick = resetGrpCmdForm;
$('grpCmdForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = $('grpId').value.trim();
  if (!id) return toast('Pilih grup terlebih dahulu.', true);
  const editing = $('grpCmdEditing').value;
  const payload = {
    name: $('grpCmdName').value.trim(),
    description: $('grpCmdDesc').value.trim(),
    reply: $('grpCmdReply').value.trim(),
    enabled: $('grpCmdEnabled').checked,
  };
  try {
    const res = await api(
      editing ? `${groupBase(id)}/commands/${encodeURIComponent(editing)}` : `${groupBase(id)}/commands`,
      { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) }
    );
    toast(res.message);
    resetGrpCmdForm();
    loadGroupDetail();
  } catch (err) { toast(err.message, true); }
});

$('btnGrpAutoShow').onclick = () => {
  resetGrpAutoForm();
  $('grpAutoForm').hidden = false;
  $('grpAutoKeyword').focus();
};
$('btnGrpAutoCancel').onclick = resetGrpAutoForm;
$('grpAutoForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = $('grpId').value.trim();
  if (!id) return toast('Pilih grup terlebih dahulu.', true);
  const editing = $('grpAutoEditing').value;
  const payload = {
    keyword: $('grpAutoKeyword').value.trim(),
    match: $('grpAutoMatch').value,
    reply: $('grpAutoReply').value.trim(),
    enabled: $('grpAutoEnabled').checked,
    ...imagePayload('grpAuto'),
  };
  try {
    const res = await api(
      editing ? `${groupBase(id)}/autoreplies/${encodeURIComponent(editing)}` : `${groupBase(id)}/autoreplies`,
      { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) }
    );
    toast(res.message);
    resetGrpAutoForm();
    loadGroupDetail();
  } catch (err) { toast(err.message, true); }
});

$('btnRefreshStats').onclick = loadStats;
$('btnClearModLog').onclick = async () => {
  if (!confirm('Hapus seluruh riwayat moderasi?')) return;
  try {
    const res = await api('/api/moderation-log', { method: 'DELETE' });
    toast(res.message);
    renderModerationLog([]);
  } catch (err) { toast(err.message, true); }
};
$('btnDownloadBackup').onclick = downloadBackup;
$('backupFile').addEventListener('change', handleRestoreFile);
$('btnRestoreBackup').onclick = restoreBackup;
$('btnDeleteGlobal').onclick = deleteGlobalConfig;

$('cfgNotify').addEventListener('change', async (event) => {
  if (event.target.checked) {
    const diizinkan = await mintaIzinNotifikasi();
    notifyEnabled = diizinkan;
    if (!diizinkan) event.target.checked = false;
  } else {
    notifyEnabled = false;
  }
  simpanPrefNotif(notifyEnabled);
  updateNotifyUI();
});

$('btnNotifyPermission').addEventListener('click', async () => {
  await mintaIzinNotifikasi();
});

initImagePicker('auto', 'autoImage', 'autoImagePreview', 'autoImageName', 'autoImageClear');
initImagePicker('bc', 'bcImage', 'bcImagePreview', 'bcImageName', 'bcImageClear');
initImagePicker('grpAuto', 'grpAutoImage', 'grpAutoImagePreview', 'grpAutoImageName', 'grpAutoImageClear');

initTheme();
initPwa();
initNotifikasi();
updateBroadcastInput(false);
initAuth();
