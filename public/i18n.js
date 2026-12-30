/*
 * Terjemahan antarmuka dashboard (Indonesia <-> Inggris).
 * Teks statis diterjemahkan otomatis lewat pencocokan teks node/atribut,
 * sehingga penambahan teks baru di halaman tidak perlu mengubah file ini
 * selama padanannya terdaftar di kamus EN di bawah.
 */
(function () {
  const STORAGE_KEY = 'botwa_lang';

  const EN = {
    // Navigasi & umum
    'Dashboard': 'Dashboard',
    'Pesan Chat': 'Chats',
    'Grup': 'Groups',
    'Statistik': 'Statistics',
    'Pengaturan': 'Settings',
    'Backup & App': 'Backup & App',
    'Mode Bot Ringkas': 'Compact Bot Mode',
    'Mode Lengkap': 'Full Mode',
    'Panel Bot WhatsApp': 'WhatsApp Bot Panel',
    'Beranda': 'Home',
    'Lainnya': 'More',
    'Menu Lainnya': 'More Menu',
    'Tutup': 'Close',
    'Keluar': 'Sign out',
    'Install App': 'Install App',
    'Pasang ke Layar Utama': 'Install to Home Screen',
    'Kontrol status, QR & log bot': 'Control bot status, QR & logs',
    'Perintah kustom, auto-reply & pesan balasan': 'Custom commands, auto-replies & message responses',
    'Jadwalkan pesan otomatis ke grup': 'Schedule automatic messages to groups',
    'Izin bot dan semua pengaturan per grup': 'Bot permissions and all per-group settings',
    'Ringkasan aktivitas pesan & pengirim teratas': 'Message activity summary & top senders',
    'Pengaturan global, Chrome & keamanan PIN': 'Global settings, Chrome & PIN security',
    'Cadangkan data, pulihkan & pasang PWA': 'Back up data, restore & install the PWA',
    'Ganti tema Gelap/Terang': 'Switch light/dark theme',
    'Filter log': 'Log filter',
    'Navigasi utama': 'Main navigation',
    'Navigasi seluler': 'Mobile navigation',

    // Autentikasi
    'Masuk ke WABOT!': 'Sign in to WABOT!',
    'Masukkan PIN dashboard untuk melanjutkan.': 'Enter the dashboard PIN to continue.',
    'PIN Dashboard': 'Dashboard PIN',
    'Masukkan PIN...': 'Enter PIN...',
    'Masuk': 'Sign in',
    'Dashboard Tidak Tersedia': 'Dashboard Unavailable',
    'Akses Jarak Jauh Diblokir': 'Remote Access Blocked',
    'Tidak dapat menghubungi server bot. Pastikan Termux dan node server.js masih berjalan, lalu muat ulang halaman.': 'Cannot reach the bot server. Make sure Termux and node server.js are still running, then reload the page.',
    'Dashboard belum memiliki UI_PIN, sehingga hanya bisa dibuka dari perangkat yang menjalankan bot (localhost). Buka di perangkat utama lalu atur UI_PIN pada tab Pengaturan agar aman diakses lewat Wi-Fi.': 'The dashboard has no UI_PIN yet, so it can only be opened from the device running the bot (localhost). Open it on the main device and set UI_PIN in the Settings tab so it is safe to access over Wi-Fi.',

    // Dashboard
    'Status Mesin WhatsApp': 'WhatsApp Engine Status',
    'Memuat status...': 'Loading status...',
    'Setiap perubahan konfigurasi perlu Restart bot untuk diterapkan.': 'Every configuration change requires a bot restart to take effect.',
    'Start': 'Start',
    'Stop': 'Stop',
    'Restart': 'Restart',
    'Status Bot': 'Bot Status',
    'Grup Aktif': 'Active Groups',
    'Pesan Hari Ini': 'Messages Today',
    'Broadcast Aktif': 'Active Broadcasts',
    'Scan QR WhatsApp': 'Scan WhatsApp QR',
    'Perlu Tautkan': 'Needs Linking',
    'Menunggu QR Code...': 'Waiting for QR code...',
    'Membuat QR Code...': 'Generating QR code...',
    'Buka WhatsApp di HP →': 'Open WhatsApp on your phone →',
    'Perangkat Tertaut': 'Linked Devices',
    'Tautkan Perangkat': 'Link a Device',
    'lalu arahkan ke kode QR di atas.': 'then point it at the QR code above.',
    'Log Aktivitas': 'Activity Log',
    'Semua': 'All',
    'Error': 'Error',
    'Bot': 'Bot',
    'UI': 'UI',
    'Auto-scroll: Aktif': 'Auto-scroll: On',
    'Auto-scroll: Dijeda': 'Auto-scroll: Paused',
    '↓ Ke Bawah': '↓ Jump to Bottom',
    'Salin': 'Copy',
    'Memuat...': 'Loading...',
    'Tidak ada log untuk filter ini.': 'No logs for this filter.',
    'Belum ada log.': 'No logs yet.',
    'Log disalin ke clipboard.': 'Logs copied to clipboard.',

    // Status bot
    'Bot mati': 'Bot stopped',
    'Menjalankan...': 'Starting...',
    'Menunggu scan QR': 'Waiting for QR scan',
    'Bot aktif': 'Bot running',
    'Terputus': 'Disconnected',
    'Menyambung ulang...': 'Reconnecting...',
    'Mati': 'Off',
    'Proses': 'Busy',
    'Aktif': 'On',
    'Nonaktif': 'Off',
    'Bot dalam keadaan mati. Klik Start untuk menyalakan bot.': 'The bot is stopped. Click Start to turn it on.',
    'Menyiapkan browser & menghubungkan ke WhatsApp Web...': 'Preparing the browser and connecting to WhatsApp Web...',
    'Silakan scan QR Code di bawah lewat WhatsApp > Perangkat Tertaut.': 'Scan the QR code below from WhatsApp > Linked Devices.',
    'Bot terhubung dan siap merespons pesan secara real-time.': 'The bot is connected and ready to respond in real time.',
    'Koneksi WhatsApp terputus. Bot akan mencoba menyambung ulang otomatis.': 'The WhatsApp connection dropped. The bot will try to reconnect automatically.',
    'Bot sedang menyambung ulang ke WhatsApp secara otomatis...': 'The bot is reconnecting to WhatsApp automatically...',
    'Terjadi kendala saat menjalankan bot. Periksa log aktivitas di bawah.': 'Something went wrong while running the bot. Check the activity log below.',
    'Status bot diperbarui.': 'Bot status updated.',
    'Dashboard tidak terhubung': 'Dashboard is not connected',

    // PWA
    'Pasang dashboard ini sebagai aplikasi Android agar langsung muncul ikon': 'Install this dashboard as an Android app so the',
    'WABOT!': 'WABOT!',
    'di layar utama dan bisa dibuka layar penuh tanpa address bar.': 'icon appears on your home screen and opens full screen without an address bar.',
    'Sudah Terpasang': 'Already Installed',
    'Aplikasi Android (PWA)': 'Android App (PWA)',
    'Pasang Aplikasi Sekarang': 'Install App Now',
    'Cara Pasang di Android': 'How to Install on Android',
    'Dashboard sudah berjalan sebagai aplikasi Android mandiri (PWA).': 'The dashboard is already running as a standalone Android app (PWA).',
    'Bot WA sedang dipasang ke layar utama...': 'Bot WA is being installed to your home screen...',
    'Aplikasi Bot WA berhasil dipasang!': 'Bot WA app installed successfully!',
    'Buka lewat Chrome di alamat http://127.0.0.1:3000/?mode=bot lalu tap menu ⋮ → Install app / Tambahkan ke Layar Utama.': 'Open http://127.0.0.1:3000/?mode=bot in Chrome, then tap the ⋮ menu → Install app / Add to Home Screen.',

    // Konfigurasi
    'Pengaturan Bot & Keamanan': 'Bot & Security Settings',
    'Prefix perintah': 'Command prefix',
    'Nomor owner (tanpa +)': 'Owner number (without +)',
    'Port dashboard': 'Dashboard port',
    'PIN Dashboard (untuk akses Wi-Fi)': 'Dashboard PIN (for Wi-Fi access)',
    'Hapus PIN dashboard saat ini (akses lokal saja)': 'Remove the current dashboard PIN (local access only)',
    'Path Chrome (kosongkan untuk deteksi otomatis)': 'Chrome path (leave empty for auto-detect)',
    'Argumen Chrome tambahan (pisahkan dengan koma)': 'Extra Chrome arguments (comma separated)',
    'Izin bot per grup sekarang diatur lewat toggle di tab': 'Bot permissions per group are now managed with the toggle in the',
    'Grup': 'Groups',
    'Jalankan bot otomatis': 'Start the bot automatically',
    'Bot langsung aktif saat dashboard dinyalakan': 'The bot starts as soon as the dashboard is turned on',
    'Hanya merespons di grup': 'Only respond in groups',
    'Abaikan pesan dari chat pribadi': 'Ignore messages from private chats',
    'Sambung ulang otomatis': 'Reconnect automatically',
    'Coba sambungkan kembali bila WhatsApp terputus (jeda 5 detik s.d. 2 menit, maks 5 kali)': 'Try to reconnect when WhatsApp drops (5 seconds to 2 minutes delay, max 5 attempts)',
    '!tagall hanya untuk admin grup': '!tagall for group admins only',
    'Owner tetap diizinkan meskipun opsi ini aktif': 'The owner is still allowed while this option is on',
    'Sambutan member baru': 'New member greeting',
    'Kirim pesan saat anggota baru bergabung': 'Send a message when a new member joins',
    'Aturan grup default (dipakai !rules)': 'Default group rules (used by !rules)',
    'Aturan grup...': 'Group rules...',
    'Pesan sambutan member baru': 'New member greeting message',
    'Variabel: {mention} (sebut sebagai @nomor member baru), {phone}, {sender}, {group}, {rules}, {prefix}, {count}, {time}. Kosongkan pesan untuk tidak mengirim sambutan.': 'Variables: {mention} (mentions the new member as @number), {phone}, {sender}, {group}, {rules}, {prefix}, {count}, {time}. Leave the message empty to send no greeting.',
    'Moderasi grup': 'Group moderation',
    'Hanya berlaku di grup. Admin grup dan owner tidak pernah dimoderasi.': 'Only applies in groups. Group admins and the owner are never moderated.',
    'Aktifkan moderasi': 'Enable moderation',
    'Sakelar utama; aturan di bawah hanya berjalan bila aktif': 'Master switch; the rules below only run when it is on',
    'Hapus pesan berisi link': 'Delete messages containing links',
    'http/https, www, dan undangan WhatsApp/Discord/Telegram': 'http/https, www, and WhatsApp/Discord/Telegram invites',
    'Deteksi spam': 'Spam detection',
    'Hapus pesan bila terlalu banyak dalam waktu singkat': 'Delete messages when too many arrive in a short time',
    'Batas pesan': 'Message limit',
    'Jendela waktu (detik)': 'Time window (seconds)',
    'Domain link yang diizinkan (pisah koma)': 'Allowed link domains (comma separated)',
    'Link ke domain ini tidak dihapus; subdomain ikut diizinkan.': 'Links to these domains are not deleted; subdomains are allowed too.',
    'Pesan peringatan moderasi': 'Moderation warning message',
    'Variabel: {mention} (sebut pelanggar) dan {reason} (alasan penghapusan).': 'Variables: {mention} (mentions the offender) and {reason} (why it was deleted).',
    'Perintah khusus admin (pisah koma)': 'Admin-only commands (comma separated)',
    'Perintah ini hanya bisa dipakai admin grup/owner.': 'These commands can only be used by group admins/the owner.',
    'juga punya opsi sendiri di atas.': 'also has its own option above.',
    'Notifikasi': 'Notifications',
    'Notifikasi browser saat bot terputus': 'Browser notification when the bot disconnects',
    'Klik "Izinkan" lalu aktifkan sakelar ini.': 'Click "Allow" then turn on this switch.',
    'Izinkan': 'Allow',
    'Notifikasi muncul selama dashboard/PWA terbuka (boleh di latar belakang), termasuk saat bot berhasil menyambung kembali.': 'Notifications appear while the dashboard/PWA is open (background is fine), including when the bot reconnects successfully.',
    'Simpan Konfigurasi': 'Save Settings',
    'Browser ini tidak mendukung notifikasi.': 'This browser does not support notifications.',
    'Aktif. Notifikasi muncul walau dashboard di latar belakang.': 'On. Notifications appear even when the dashboard is in the background.',
    'Izin aktif. Aktifkan sakelar untuk menerima notifikasi.': 'Permission granted. Turn on the switch to receive notifications.',
    'Izin ditolak. Ubah lewat pengaturan situs di browser.': 'Permission denied. Change it in the browser site settings.',
    'Izin notifikasi diberikan.': 'Notification permission granted.',
    'Izin notifikasi belum diberikan.': 'Notification permission was not granted.',
    'Bot WhatsApp terputus': 'WhatsApp bot disconnected',
    'Bot WhatsApp tersambung lagi': 'WhatsApp bot reconnected',
    'Bot kembali aktif dan siap merespons pesan.': 'The bot is active again and ready to respond.',
    'PIN berhasil diubah. Silakan masuk dengan PIN baru.': 'PIN changed successfully. Please sign in with the new PIN.',
    'PIN aktif (kosongkan untuk mempertahankan)': 'PIN is active (leave empty to keep it)',
    'Kosongkan bila lokal saja': 'Leave empty for local access only',

    // Perintah
    'Cari perintah...': 'Search commands...',
    '+ Tambah Perintah': '+ Add Command',
    'Tambah Perintah': 'Add Command',
    'Tambah Auto-reply': 'Add Auto-reply',
    'Tambah Broadcast': 'Add Broadcast',
    'Ke Bawah': 'Down',
    'Perintah Baru': 'New Command',
    'Edit Perintah': 'Edit Command',
    'Nama perintah (tanpa prefix)': 'Command name (without prefix)',
    'Deskripsi (muncul di help)': 'Description (shown in help)',
    'Tampilkan di': 'Show in',
    'Tampil di': 'Shown in',
    'Semua chat': 'All chats',
    'Hanya pesan pribadi': 'Private chats only',
    'Hanya grup': 'Groups only',
    'Pribadi': 'Private',
    'Grup': 'Group',
    'Balasan bot': 'Bot reply',
    'Sisipkan:': 'Insert:',
    'Aktifkan perintah': 'Enable command',
    'Simpan Perintah': 'Save Command',
    'Batal': 'Cancel',
    'Atur Tampilan Perintah': 'Command Visibility',
    'Tampilkan perintah bawaan ini di': 'Show this built-in command in',
    'Pengaturan ini berlaku untuk perintah bawaan dan langsung memengaruhi': 'This setting applies to built-in commands and directly affects',
    'serta apakah perintahnya bisa dipakai di chat tersebut.': 'and whether the command can be used in that chat.',
    'Simpan Tampilan': 'Save Visibility',
    'Perintah': 'Command',
    'Deskripsi': 'Description',
    'Balasan': 'Reply',
    'Status': 'Status',
    'Aksi': 'Actions',
    'Edit': 'Edit',
    'Hapus': 'Delete',
    'Atur': 'Set',
    'bawaan': 'built-in',
    'kustom': 'custom',
    '(perintah bawaan)': '(built-in command)',
    'Tidak ada perintah yang cocok.': 'No matching commands.',
    'Tidak ada grup yang cocok.': 'No matching groups.',

    // Auto-reply
    'Cari kata kunci...': 'Search keywords...',
    '+ Tambah Auto-reply': '+ Add Auto-reply',
    'Auto-reply Baru': 'New Auto-reply',
    'Edit Auto-reply': 'Edit Auto-reply',
    'Kata kunci': 'Keyword',
    'Pencocokan': 'Matching',
    'Mengandung kata kunci': 'Contains the keyword',
    'Dimulai dengan kata kunci': 'Starts with the keyword',
    'Persis sama': 'Exactly the same',
    'Cocokkan': 'Match',
    'Mengandung': 'Contains',
    'Dimulai dengan': 'Starts with',
    'Berlaku di': 'Applies in',
    'Berlaku di (pilih tujuan auto-reply)': 'Applies in (choose where the auto-reply works)',
    'Semua chat (Pribadi & Grup yang diizinkan)': 'All chats (private & allowed groups)',
    'Hanya Chat Pribadi': 'Private chats only',
    'Semua Grup (tanpa Chat Pribadi)': 'All groups (no private chats)',
    'Pilih Target Spesifik (Pribadi / Grup tertentu)': 'Choose specific targets (private / selected groups)',
    'Centang ke mana saja auto-reply ini aktif:': 'Tick where this auto-reply is active:',
    'Pilih Semua': 'Select All',
    'Kosongkan': 'Clear',
    'ID grup tambahan manual (opsional, pisahkan koma)': 'Additional manual group IDs (optional, comma separated)',
    'Chat Pribadi': 'Private Chat',
    'Chat pribadi': 'Private chat',
    'Semua grup': 'All groups',
    'Belum dipilih': 'Nothing selected',
    'Balasan': 'Reply',
    'Gambar (opsional)': 'Image (optional)',
    'Pilih Gambar': 'Choose Image',
    'Hapus Gambar': 'Remove Image',
    'Tanpa gambar': 'No image',
    'Gambar': 'Image',
    'Gambar baru dipilih': 'New image selected',
    'Balasan boleh berupa teks, gambar, atau keduanya. Maksimal 4 MB.': 'A reply can be text, an image, or both. Maximum 4 MB.',
    'Aktifkan auto-reply': 'Enable auto-reply',
    'Simpan Auto-reply': 'Save Auto-reply',
    'Target': 'Target',
    'Belum ada auto-reply yang cocok.': 'No matching auto-replies.',
    'Belum ada inbox auto-reply.': 'No auto-replies yet.',
    'Tidak ada auto-reply yang cocok.': 'No matching auto-replies.',
    'Pengaturan global "Hanya merespons di grup" sedang aktif — Chat Pribadi tidak akan dibalas sebelum opsi itu dimatikan di tab Pengaturan.': 'The global "Only respond in groups" option is on — private chats will not be answered until it is turned off in the Settings tab.',
    'Auto-reply grup diaktifkan.': 'Group auto-reply enabled.',
    'Auto-reply grup dimatikan.': 'Group auto-reply disabled.',
    'Perintah grup diaktifkan.': 'Group command enabled.',
    'Perintah grup dimatikan.': 'Group command disabled.',
    'Belum ada perintah khusus grup ini.': 'No commands specific to this group yet.',
    'Belum ada auto-reply khusus grup ini.': 'No auto-replies specific to this group yet.',

    // Balas AI
    'Balas AI': 'AI Replies',
    'Bot menjawab pesan yang tidak cocok dengan auto-reply memakai API AI kompatibel-OpenAI (mis. Z.ai). Pengaturan langsung aktif tanpa restart bot.': 'The bot answers messages that match no auto-reply using an OpenAI-compatible AI API (e.g. Z.ai). Settings apply immediately without a bot restart.',
    'Aktifkan balas AI': 'Enable AI replies',
    'Model': 'Model',
    'Base URL API (OpenAI-compatible)': 'API base URL (OpenAI-compatible)',
    'API key': 'API key',
    'Belum diatur': 'Not set',
    'Kunci disimpan lokal di data/ai-config.json dan tidak ikut backup.': 'The key is stored locally in data/ai-config.json and is not included in backups.',
    'API key sudah tersimpan. Kosongkan kolom untuk mempertahankannya. Kunci tidak ikut backup.': 'An API key is already saved. Leave the field empty to keep it. The key is not included in backups.',
    'API key belum diatur. Kunci disimpan lokal di data/ai-config.json dan tidak ikut backup.': 'No API key yet. The key is stored locally in data/ai-config.json and is not included in backups.',
    'Instruksi sistem (kepribadian bot)': 'System instructions (bot personality)',
    'Simpan Balas AI': 'Save AI Replies',
    'Tes Balasan': 'Test Reply',
    'Menghubungi AI...': 'Contacting the AI...',

    // Broadcast
    'Cari broadcast...': 'Search broadcasts...',
    '+ Tambah Broadcast': '+ Add Broadcast',
    'Broadcast Baru': 'New Broadcast',
    'Edit Broadcast': 'Edit Broadcast',
    'Nama broadcast': 'Broadcast name',
    'Kirim ke': 'Send to',
    'Semua grup yang diizinkan': 'All allowed groups',
    'Jenis jadwal': 'Schedule type',
    'Setiap hari (jam WIB)': 'Every day (WIB time)',
    'Interval (menit)': 'Interval (minutes)',
    'Interval (menit, 1–10080)': 'Interval (minutes, 1–10080)',
    'Sekali (tanggal & jam WIB)': 'Once (date & time WIB)',
    'Jam (WIB)': 'Time (WIB)',
    'Tanggal & jam (WIB)': 'Date & time (WIB)',
    'Pesan': 'Message',
    'Pesan yang dikirim ke grup...': 'Message sent to the group...',
    'Broadcast boleh berupa teks, gambar, atau teks dengan caption gambar. Maksimal 4 MB.': 'A broadcast can be text, an image, or text with an image caption. Maximum 4 MB.',
    'Aktifkan jadwal': 'Enable schedule',
    'Simpan Broadcast': 'Save Broadcast',
    'Semua jadwal memakai zona waktu Asia/Jakarta (WIB).': 'All schedules use the Asia/Jakarta time zone (WIB).',
    'Nama': 'Name',
    'Jadwal': 'Schedule',
    'Kirim': 'Send',
    'Belum ada broadcast.': 'No broadcasts yet.',
    'Terakhir: ': 'Last: ',

    // Group
    'Daftar Grup': 'Group List',
    'Muat ulang': 'Reload',
    'Cari nama atau ID grup...': 'Search group name or ID...',
    'Pengaturan Grup': 'Group Settings',
    'Grup Baru': 'New Group',
    'Izinkan bot di grup ini': 'Allow the bot in this group',
    'Dimatikan = bot mengabaikan pesan dari grup ini': 'Off = the bot ignores messages from this group',
    'Pesan & sambutan grup ini': 'Messages & greetings for this group',
    'Prefix grup (kosongkan = pakai prefix global)': 'Group prefix (empty = use global prefix)',
    'Aturan grup (kosongkan = pakai aturan global)': 'Group rules (empty = use global rules)',
    'Aturan khusus grup ini...': 'Rules specific to this group...',
    'Pakai pengaturan global': 'Use global setting',
    'Ya, hanya admin': 'Yes, admins only',
    'Tidak, semua anggota boleh': 'No, all members allowed',
    'Aktif untuk grup ini': 'On for this group',
    'Nonaktif untuk grup ini': 'Off for this group',
    'Pesan sambutan grup ini (kosongkan = pakai global)': 'Greeting message for this group (empty = use global)',
    '{mention} akan menyebut member baru sebagai @nomor.': '{mention} mentions the new member as @number.',
    'Moderasi grup ini': 'Moderation for this group',
    'Moderasi': 'Moderation',
    'Ya': 'Yes',
    'Tidak': 'No',
    'Perintah khusus admin grup ini (kosongkan = pakai global)': 'Admin-only commands for this group (empty = use global)',
    'Simpan Pengaturan': 'Save Settings',
    'Kembali ke Global': 'Reset to Global',
    'Perintah khusus grup ini': 'Commands specific to this group',
    'Auto-reply khusus grup ini': 'Auto-replies specific to this group',
    'Belum ada grup terdeteksi. Pastikan bot aktif.': 'No groups detected yet. Make sure the bot is running.',
    'Bot mati di grup ini': 'Bot off in this group',
    'Bot aktif di grup ini': 'Bot active in this group',
    'anggota': 'members',
    'Pilih grup terlebih dahulu.': 'Select a group first.',

    // Statistik
    'Statistik Pesan': 'Message Statistics',
    'Total Pesan': 'Total Messages',
    'Hari Ini': 'Today',
    'Pengirim Tercatat': 'Recorded Senders',
    'Aktivitas 14 hari terakhir': 'Activity over the last 14 days',
    'Ketuk batang grafik untuk detail': 'Tap a chart bar for details',
    'Pengirim Teratas': 'Top Senders',
    'Pengirim': 'Sender',
    'Belum ada aktivitas': 'No activity yet',
    'Belum ada pesan tercatat.': 'No messages recorded yet.',
    'Belum ada pengirim tercatat.': 'No senders recorded yet.',
    'pesan': 'messages',

    // Jam tenang, batas laju & statistik lanjutan
    'Jam tenang & batas balasan': 'Quiet hours & reply limits',
    'Aktifkan jam tenang': 'Enable quiet hours',
    'Auto-reply & balasan AI berhenti; broadcast terjadwal dikirim setelah jam tenang berakhir': 'Auto-replies & AI answers pause; scheduled broadcasts are sent after quiet hours end',
    'Mulai jam tenang (WIB)': 'Quiet hours start (WIB)',
    'Selesai jam tenang (WIB)': 'Quiet hours end (WIB)',
    'Jam mulai lebih besar dari jam selesai berarti jendela melewati tengah malam (mis. 22:00–07:00). Perintah tetap bisa dipakai saat jam tenang.': 'A start later than the end means the window crosses midnight (e.g. 22:00–07:00). Commands still work during quiet hours.',
    'Nomor/JID yang diabaikan (pisah koma)': 'Ignored numbers/JIDs (comma separated)',
    'Pesan dari nomor atau grup ini tidak dihitung, tidak dimoderasi, dan tidak dibalas.': 'Messages from these numbers or groups are not counted, not moderated, and not answered.',
    'Jeda antar perintah per pengirim (detik, 0 = mati)': 'Delay between commands per sender (seconds, 0 = off)',
    'Jeda !tagall per pengirim (detik, 0 = mati)': '!tagall delay per sender (seconds, 0 = off)',
    'Jeda auto-reply per pengirim (menit, 0 = mati)': 'Auto-reply delay per sender (minutes, 0 = off)',
    'Jeda per pengirim (detik, opsional)': 'Delay per sender (seconds, optional)',
    'Batas balasan AI per chat per hari (0 = tanpa batas)': 'AI replies per chat per day (0 = unlimited)',
    'Pesan Dimoderasi': 'Moderated Messages',
    'Balasan AI': 'AI Replies',
    'Error Kirim': 'Send Errors',
    'Aktivitas per Grup': 'Activity per Group',
    'Grup': 'Group',
    'Anggota aktif': 'Active members',
    'Perintah Terpakai': 'Commands Used',
    'Perintah': 'Command',
    'Jumlah': 'Count',
    'Riwayat Moderasi': 'Moderation History',
    'Pesan terakhir yang dihapus otomatis oleh moderasi.': 'The latest messages removed automatically by moderation.',
    'Bersihkan': 'Clear',
    'Waktu': 'Time',
    'Pelaku': 'Sender',
    'Alasan': 'Reason',
    'Belum ada aktivitas grup.': 'No group activity yet.',
    'Belum ada perintah yang tercatat.': 'No commands recorded yet.',
    'Belum ada pesan yang dimoderasi.': 'No moderated messages yet.',
    'Hapus seluruh riwayat moderasi?': 'Delete the entire moderation history?',
    'Riwayat moderasi dibersihkan.': 'Moderation history cleared.',

    // Backup
    'Backup & Restore': 'Backup & Restore',
    'Unduh Backup (.json)': 'Download Backup (.json)',
    'Pilih File Backup': 'Choose Backup File',
    'Pulihkan': 'Restore',
    'Backup berisi konfigurasi (.env), perintah kustom, auto-reply, pengaturan grup, broadcast, dan statistik. File gambar di': 'The backup contains configuration (.env), custom commands, auto-replies, group settings, broadcasts, and statistics. Image files in',
    'dan sesi WhatsApp': 'and the WhatsApp session',
    'tidak ikut dicadangkan.': 'are not included.',
    'Hapus Konfigurasi Global': 'Delete Global Configuration',
    'Menghapus': 'Deletes',
    'pengaturan global': 'global settings',
    '(aturan, sambutan, moderasi, daftar perintah admin), semua': '(rules, greetings, moderation, admin command list), all',
    'perintah kustom': 'custom commands',
    'auto-reply global': 'global auto-replies',
    ', dan semua': ', and all',
    'jadwal broadcast': 'scheduled broadcasts',
    '.': '.',
    'Tidak menghapus: statistik pesan, pengaturan/perintah/auto-reply per grup, sesi WhatsApp, dan file': 'Does not delete: message statistics, per-group settings/commands/auto-replies, the WhatsApp session, and the',
    'Unduh backup dulu bila ragu.': 'Download a backup first if unsure.',
    'Backup berhasil diunduh.': 'Backup downloaded.',
    'Restore selesai. Klik Restart pada tab Dashboard jika ada perubahan konfigurasi.': 'Restore complete. Click Restart on the Dashboard tab if the configuration changed.',
    'Timpa data saat ini dengan isi backup ini?': 'Overwrite the current data with this backup?',
    'Format backup tidak valid.': 'Invalid backup format.',
    'Konfirmasi dibatalkan.': 'Confirmation cancelled.',
    'HAPUS': 'DELETE',
    'Hapus konfigurasi GLOBAL?\n\nYang dihapus: pengaturan global, semua perintah kustom, auto-reply global, dan semua jadwal broadcast.\nStatistik dan pengaturan per grup TIDAK dihapus.\n\nKetik HAPUS untuk melanjutkan:': 'Delete the GLOBAL configuration?\n\nThis deletes: global settings, all custom commands, global auto-replies, and all scheduled broadcasts.\nStatistics and per-group settings are NOT deleted.\n\nType DELETE to continue:',

    // Gambar
    'Gunakan gambar JPG, PNG, WEBP, atau GIF.': 'Use a JPG, PNG, WEBP, or GIF image.',
    'Ukuran gambar maksimal 4 MB.': 'Maximum image size is 4 MB.',
    'Pratinjau gambar': 'Image preview',
    'QR Code WhatsApp': 'WhatsApp QR Code',

    // Lain-lain
    'Permintaan gagal.': 'Request failed.',
    'Bot diizinkan di grup ini.': 'Bot allowed in this group.',
    'Bot dimatikan di grup ini.': 'Bot disabled in this group.',
    'Simpan': 'Save',
    'Ya, aktifkan': 'Yes, enable',
    'Bahasa': 'Language',
    'Ganti bahasa': 'Change language',
    'Panduan perintah cepat': 'Quick command guide',
    'Ketik di WhatsApp · prefix': 'Type in WhatsApp · prefix',
    'Menu utama perintah bot': 'Main bot command menu',
    'Daftar perintah yang tersedia': 'List of available commands',
    'Cek status bot dan respons': 'Check bot status and response',
    'Tanggal dan jam WIB': 'Date and time WIB',
    'Mengulang teks yang dikirim': 'Repeat sent text',
    'Info grup dan ID grup': 'Group info and group ID',
    'Daftar admin grup': 'Group admin list',
    'Aturan grup': 'Group rules',
    'Statistik pengirim teratas': 'Top sender statistics',
    'Mention semua anggota grup': 'Mention all group members',
    'Ringkasan statistik utama': 'Main statistics summary',
    'Kondisi koneksi': 'Connection status',
    'Grup yang diizinkan': 'Allowed groups',
    'Sejak 00:00 WIB': 'Since 00:00 WIB',
    'Jadwal berjalan': 'Running schedules',
    'Nyalakan bot WhatsApp': 'Turn on WhatsApp bot',
    'Hentikan bot WhatsApp': 'Stop WhatsApp bot',
    'Mulai ulang bot WhatsApp': 'Restart WhatsApp bot',
    'Pasang aplikasi ke layar utama': 'Install app to home screen',
    'Pasang App': 'Install App',
    'Ganti ke Bahasa Inggris': 'Switch to English',
    'Ganti ke Bahasa Indonesia': 'Switch to Indonesian',
    'Ganti tema Gelap/Terang': 'Switch light/dark theme',
    'Kembali ke Dashboard': 'Back to Dashboard',
    'WABOT! - kembali ke Dashboard': 'WABOT! - back to Dashboard',
    'QR Code WhatsApp': 'WhatsApp QR Code',
    'Pantau pesan sistem, bot, dan error terbaru.': 'Monitor system, bot, and recent error messages.',
    'Unduh Backup (.json)': 'Download Backup (.json)',
    'Cadangkan data, pulihkan & pasang PWA': 'Back up data, restore & install the PWA',
    'Pasang Aplikasi Android': 'Install Android App',
    'Buka Mode Ringkas': 'Open Compact Mode',
    'Panel Bot WhatsApp': 'WhatsApp Bot Panel',
    'Masuk Dashboard Bot WA': 'Sign in to Bot WA Dashboard',
};

  const RULES = [
    [/^(\d+) pesan$/, '$1 messages'],
    [/^(.+) · (\d+) anggota$/, '$1 · $2 members'],
    [/^(\d+) anggota$/, '$1 members'],
    [/^Atur Tampilan: (.+)$/, 'Visibility: $1'],
    [/^Aktifkan (.+)$/, 'Enable $1'],
    [/^(\d{4}-\d{2}-\d{2}): (\d+) pesan$/, '$1: $2 messages'],
    [/^Harian (.+)$/, 'Daily $1'],
    [/^Tiap (\d+) menit$/, 'Every $1 minutes'],
    [/^Sekali (.+)$/, 'Once $1'],
    [/^Terakhir: (.+)$/, 'Last: $1'],
    [/^(.+) \(grup tidak terdeteksi\)$/, '$1 (group not detected)'],
    [/^(\d+) anggota · (.+)$/, '$1 members · $2'],
    [/^Hapus perintah (.+)\?$/, 'Delete command $1?'],
    [/^Hapus auto-reply "(.+)"\?$/, 'Delete auto-reply "$1"?'],
    [/^Hapus auto-reply "(.+)" dari grup ini\?$/, 'Delete auto-reply "$1" from this group?'],
    [/^Hapus broadcast "(.+)"\?$/, 'Delete broadcast "$1"?'],
    [/^Hapus perintah (.+) dari grup ini\?$/, 'Delete command $1 from this group?'],
    [/^Hapus pengaturan khusus grup (.+) dan kembali ke global\?$/, 'Delete settings specific to group $1 and revert to global?'],
    [/^(.+) lainnya$/, '$1 more'],
    [/^File "(.+)" siap dipulihkan \((\d+) bagian, (\d+) entri daftar\)\. Klik Pulihkan untuk menerapkannya\.$/, 'File "$1" is ready to restore ($2 sections, $3 list entries). Click Restore to apply it.'],
    [/^Gagal membaca file: (.+)$/, 'Failed to read the file: $1'],
  ];

  let lang = 'id';
  const textOriginals = new WeakMap();
  const attrOriginals = new WeakMap();

  function lookup(core) {
    if (Object.prototype.hasOwnProperty.call(EN, core)) return EN[core];
    for (const [re, out] of RULES) {
      if (re.test(core)) return core.replace(re, out);
    }
    return null;
  }

  function translateValue(raw) {
    if (!raw) return raw;
    const lead = (raw.match(/^\s*/) || [''])[0];
    const trail = (raw.match(/\s*$/) || [''])[0];
    const core = raw.slice(lead.length, raw.length - trail.length);
    if (!core) return raw;
    const out = lookup(core);
    return out === null ? raw : lead + out + trail;
  }

  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'data-label'];

  function translateTextNode(node) {
    const current = node.nodeValue;
    const next = translateValue(current);
    if (next === current) return;
    textOriginals.set(node, { orig: current, out: next });
    node.nodeValue = next;
  }

  function translateAttrs(el) {
    if (!el || el.nodeType !== 1) return;
    let map = attrOriginals.get(el);
    for (const name of ATTRS) {
      const current = el.getAttribute(name);
      if (current == null) continue;
      const next = translateValue(current);
      if (next === current) continue;
      if (!map) { map = {}; attrOriginals.set(el, map); }
      map[name] = { orig: current, out: next };
      el.setAttribute(name, next);
    }
  }

  function shouldSkip(el) {
    const tag = el.tagName;
    return tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'NOSCRIPT';
  }

  function walk(root, fn) {
    if (!root) return;
    if (root.nodeType === 3) { fn(root, null); return; }
    if (root.nodeType === 1 && shouldSkip(root)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode(node) {
        if (node.nodeType === 1) return shouldSkip(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let node = walker.currentNode;
    if (node && node.nodeType === 1) fn(null, node);
    while ((node = walker.nextNode())) {
      if (node.nodeType === 3) fn(node, null);
      else fn(null, node);
    }
  }

  function translateTree(root) {
    walk(root, (textNode, el) => {
      if (textNode) translateTextNode(textNode);
      else translateAttrs(el);
    });
  }

  function restoreTree() {
    walk(document.body, (textNode, el) => {
      if (textNode) {
        const entry = textOriginals.get(textNode);
        if (entry && textNode.nodeValue === entry.out) textNode.nodeValue = entry.orig;
      } else if (el) {
        const map = attrOriginals.get(el);
        if (!map) return;
        for (const name of Object.keys(map)) {
          const entry = map[name];
          if (el.getAttribute(name) === entry.out) el.setAttribute(name, entry.orig);
        }
      }
    });
  }

  const observer = typeof MutationObserver !== 'undefined'
    ? new MutationObserver((mutations) => {
      if (lang !== 'en') return;
      for (const m of mutations) {
        if (m.type === 'characterData') translateTextNode(m.target);
        else if (m.type === 'attributes') translateAttrs(m.target);
        else {
          m.addedNodes.forEach((node) => {
            if (node.nodeType === 3) translateTextNode(node);
            else if (node.nodeType === 1) translateTree(node);
          });
        }
      }
    })
    : null;

  function startObserver() {
    if (!observer) return;
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
  }

  function updateButtons() {
    const ids = ['btnLang'];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.textContent = lang === 'en' ? 'ID' : 'EN';
      el.setAttribute('title', lang === 'en' ? 'Ganti ke Bahasa Indonesia' : 'Switch to English');
      el.setAttribute('aria-label', lang === 'en' ? 'Ganti ke Bahasa Indonesia' : 'Switch to English');
    }
  }

  function apply(next) {
    lang = next === 'en' ? 'en' : 'id';
    document.documentElement.setAttribute('lang', lang);
    if (lang === 'en') translateTree(document.body);
    else restoreTree();
    updateButtons();
  }

  const I18N = {
    getLang: () => lang,
    setLang(next) {
      const normalized = next === 'en' ? 'en' : 'id';
      try { localStorage.setItem(STORAGE_KEY, normalized); } catch (_) {}
      apply(normalized);
    },
    toggle() {
      I18N.setLang(lang === 'en' ? 'id' : 'en');
      return lang;
    },
    t: (text) => translateValue(text),
    apply,
  };

  try {
    lang = localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'id';
  } catch (_) {
    lang = 'id';
  }

  window.I18N = I18N;

  function init() {
    const btn = document.getElementById('btnLang');
    if (btn) btn.addEventListener('click', () => I18N.toggle());
    apply(lang);
    startObserver();
  }

  if (document.body) {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init);
  }
})();
