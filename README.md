# WABOT! (WhatsApp BOT!) — Paket Uji Beta (v1.1.0-beta.1)

> **Untuk penguji beta:** paket ini bersih — tidak berisi sesi WhatsApp, data, `.env`, maupun `node_modules` milik pengembang. Semua itu dibuat sendiri di perangkat Anda saat pertama kali dijalankan (scan QR sekali saja).
>
> **Mulai cepat (desktop):** pasang Node.js 18+, lalu di folder ini jalankan `npm install` → `npm start` → buka **http://localhost:3000** → klik **Start** → scan QR lewat WhatsApp → *Perangkat Tertaut*. Detail lengkap ada di bagian "Cara menjalankan" di bawah. Mohon laporkan bug beserta kronologi dan isi log dari dashboard.

Bot WhatsApp sederhana menggunakan [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js) dan Node.js.

> **Catatan update versi ini (v1.0.3):** lihat [CHANGELOG.md](CHANGELOG.md) untuk daftar perbaikan bug, keamanan, dan stabilitas dari versi sebelumnya. Folder ini tidak menyalin sesi WhatsApp; lakukan scan QR sekali kali saat pertama menjalankan.

## Fitur
- Login dengan scan QR (sesi tersimpan, tidak perlu scan ulang tiap restart)
- Auto-reply kata kunci yang bisa diatur dari dashboard (default: sapaan & "terima kasih")
- Perintah: `!help`, `!ping`, `!echo <teks>`, `!waktu`, `!group`, `!menu`, `!tagall`, `!stats`, `!admin`, `!rules`
- `!help` — daftar perintah **menyesuaikan chat**: perintah khusus grup hanya muncul di grupnya, perintah dengan pilihan **Tampilkan di** hanya muncul di pribadi/grup yang dipilih, dan auto-reply hanya muncul di chat/grup yang menjadi targetnya. Daftar ini dibaca ulang setiap kali dipanggil, jadi tambah/ubah/hapus dari dashboard langsung terlihat.
- `!menu` — menampilkan menu ringkas perintah umum, grup, dan perintah kustom
- `!tagall` — mention semua anggota grup (opsional hanya admin)
- `!stats` — statistik pesan terbanyak, `!admin` — daftar admin, `!rules` — aturan grup
- Sambutan otomatis untuk member baru (bisa diatur global/per grup, dengan mention)
- Mendukung chat pribadi dan grup (dengan opsi pembatasan grup)
- **Dashboard web** untuk start/stop/restart bot, melihat QR & log, mengedit pengaturan, menambah perintah, dan mengelola auto-reply tanpa coding
- Perintah kustom & auto-reply langsung aktif tanpa restart
- **Moderasi grup**: hapus otomatis pesan berisi link (dengan daftar domain yang diizinkan) dan deteksi spam beruntun; admin grup & owner tidak dimoderasi
- **Perintah khusus admin**: tandai perintah apa pun (bawaan/kustom) agar hanya bisa dipakai admin grup atau owner, global maupun per grup
- **Balas AI**: pesan yang tidak cocok dengan auto-reply bisa dijawab otomatis memakai API AI kompatibel-OpenAI (mis. Z.ai). Atur base URL, model, API key, cakupan chat (pribadi/grup), dan instruksi sistem dari tab **Pesan Chat**. Riwayat singkat per chat membuat balasan tetap nyambung; pengaturan langsung aktif tanpa restart
- **Jam tenang (quiet hours)**: jendela waktu WIB (boleh melewati tengah malam, mis. 22:00–07:00). Auto-reply dan balasan AI berhenti selama jendela; perintah tetap dilayani; broadcast yang jatuh di dalamnya ditunda sampai jendela berakhir
- **Batas laju**: jeda umum antar perintah per pengirim, jeda khusus `!tagall`, jeda khusus per perintah kustom (kolom opsional di form perintah), dan jeda auto-reply per pengirim untuk mencegah balasan berulang/loop
- **Daftar abaikan**: nomor atau JID grup yang pesannya tidak dihitung, tidak dimoderasi, dan tidak dibalas
- **Batas balasan AI per chat per hari** dengan penghitung yang disimpan di `data/ai-usage.json`
- Pengaturan berbeda per grup (prefix, aturan, opsi `!tagall`, sambutan member baru)
- **Statistik yang bisa ditindak**: pesan per grup, anggota aktif per grup, perintah yang paling sering dipakai, jumlah pesan dimoderasi, balasan AI sukses/gagal, dan error kirim — semuanya di tab **Statistik**
- **Riwayat moderasi**: 200 pesan terakhir yang dihapus otomatis (waktu, grup, pelaku, alasan, kutipan pesan) bisa dilihat dan dibersihkan dari dashboard
- Statistik pesan dengan grafik 14 hari terakhir
- Sambung ulang otomatis + notifikasi browser saat WhatsApp terputus
- Backup & restore seluruh data lewat dashboard, plus hapus konfigurasi global

## Persyaratan
- Node.js 18 atau lebih baru (Express 5 membutuhkan minimal Node 18)
- WhatsApp aktif di ponsel untuk scan QR pertama kali

## Cara menjalankan

Bot **hanya bisa dijalankan lewat dashboard**. Mode terminal langsung (`node src/index.js`) sudah dinonaktifkan dan akan ditolak.

```bash
npm install
npm run ui
```

`npm start` juga membuka dashboard yang sama. Tidak ada lagi perintah `npm run dev`.

Untuk menghentikan dashboard dari terminal lain: `npm stop`. Script ini mencari proses yang mendengar `UI_PORT` (default 3000) lalu menghentikannya. Cara paling aman tetap menekan `Ctrl+C` di terminal tempat `npm run ui` dijalankan.

Lalu buka **http://localhost:3000** di browser:

1. Masuk tab **Dashboard**, klik **Start**.
2. Jika perlu, scan QR yang tampil di dashboard lewat WhatsApp → **Perangkat Tertaut**.
3. Tunggu status menjadi **Bot aktif**, lalu coba `!help` di chat/grup.

Semua Start / Stop / Restart dilakukan dari dashboard. Terminal cukup untuk menyalakan dashboard saja.

> Jika unduhan Chromium gagal / lambat, bot akan memakai Chrome yang sudah terpasang di sistem. Untuk memaksa lewati unduhan Chromium saat install:
>
> ```powershell
> $env:PUPPETEER_SKIP_DOWNLOAD = '1'
> npm install
> ```
>
> Path Chrome terdeteksi otomatis. Jika tidak, isi `CHROME_PATH` di file `.env`.

## Dashboard Web (UI)

Dashboard menyediakan:

- **Bahasa Indonesia / Inggris** — tombol **EN/ID** di bilah atas mengganti seluruh teks dashboard tanpa memuat ulang halaman; pilihan tersimpan di perangkat dan teks yang muncul belakangan (status, tabel, toast) ikut diterjemahkan.
- **Dashboard** — tombol Start / Stop / Restart, QR code (gambar), dan log bot secara real-time.
- **Konfigurasi** — form untuk `BOT_PREFIX`, `OWNER_NUMBER`, `CHROME_PATH`, `CHROME_ARGS`, `GROUP_ONLY`, `UI_PORT`, `UI_PIN`, `AUTO_START_BOT`, `AUTO_RECONNECT`, aturan grup (`!rules`), opsi `!tagall` hanya admin, sambutan member baru, pengaturan moderasi (anti-link, anti-spam, whitelist domain, pesan peringatan), daftar perintah khusus admin, **jam tenang**, **daftar abaikan**, serta **batas laju** (jeda perintah, `!tagall`, dan auto-reply). Izin bot tidak diatur di sini lagi, melainkan lewat toggle pada tab **Group**. Klik Simpan lalu **Restart** untuk menerapkan perubahan `.env` (aturan grup & sambutan langsung aktif; perubahan `UI_PORT` butuh restart server).
- **Keamanan Wi-Fi (`UI_PIN`)** — secara default dashboard hanya mengizinkan akses dari perangkat lokal (`localhost`). Jika ingin mengakses dashboard dari perangkat lain di Wi-Fi yang sama, atur `UI_PIN` di tab **Konfigurasi** atau `.env`. Mulai v1.0.3, `.env` adalah sumber kebenaran PIN; nilai `UI_PIN` dari environment OS tidak lagi mengalahkan perubahan lewat UI. Tanpa PIN, halaman dashboard juga ikut diblokir untuk akses jarak jauh.
- **Pesan Chat** — satu tab untuk perintah kustom (tambah/edit/hapus) dan auto-reply kata kunci (mengandung / awalan / persis). Setiap perintah kustom punya pilihan **Tampilkan di** (semua chat / hanya pribadi / hanya grup); perintah bawaan juga bisa diatur lewat tombol **Atur** pada barisnya. Pilihan ini langsung memengaruhi `!help` dan apakah perintah bisa dipakai di chat tersebut. Berlaku global, langsung aktif tanpa restart. Auto-reply bisa berupa teks, **gambar** (JPG/PNG/WEBP/GIF maks. 4 MB), atau gambar dengan caption.
- **Broadcast** — jadwalkan pesan ke semua grup yang diizinkan atau grup tertentu (harian jam WIB, interval menit, atau sekali pada tanggal tertentu). ada tombol **Kirim** untuk uji coba. Pesan broadcast juga bisa berupa **gambar** dengan caption teks.
- **Group** — klik grup dalam daftar, lalu semua pengaturan grup itu ada di satu halaman: toggle **Izinkan bot**, prefix, aturan, `!tagall`, sambutan, override moderasi (aktif/anti-link/anti-spam/perintah admin), **perintah kustom grup**, dan **auto-reply grup** (termasuk balasan bergambar). Tidak perlu bolak-balik tab. Kosongkan kolom untuk memakai pengaturan global; tombol **Kembali ke Global** menghapus override.

### Pesan sambutan member baru

Aktifkan **Sambutan member baru** di tab Konfigurasi (atau override di tab **Group**), lalu isi pesan. Variabel yang tersedia: `{mention}` (member baru disebut sebagai `@nomor telepon`), `{phone}` (nomor tanpa `@`), `{sender}` (nama/nomor mereka), `{group}` (nama grup), `{rules}` (aturan grup yang berlaku), `{prefix}`, `{count}` (jumlah anggota), dan `{time}` (WIB). Contoh:

```
👋 Selamat datang {mention} di *{group}*!
Sebelum mulai, silakan baca aturan:
{rules}
```

Sambutan dikirim sekali per notifikasi join (dedup 10 menit, ditandai **setelah** pesan benar-benar terkirim — bila pengiriman gagal, percobaan berikutnya tetap dikirim) dan hanya untuk grup yang tombol **Izinkan bot**-nya aktif. Jika WhatsApp mengirim ID `@lid`, bot menerjemahkannya ke nomor telepon agar mention tetap berbentuk `@628xxxx`. Untuk menonaktifkan di grup tertentu, matikan toggle izin atau pilih **Nonaktif untuk grup ini** pada tab Group.
- **Statistik** — total pesan, jumlah grup, pengirim teratas, grafik aktivitas 14 hari terakhir, aktivitas per grup, perintah terpakai, jumlah pesan dimoderasi, balasan AI, error kirim, dan **Riwayat Moderasi** (bisa dibersihkan).
- **Backup** — unduh semua pengaturan & data sebagai `.json`, lalu pulihkan lewat file. Gambar auto-reply/broadcast tersimpan di `data/media` dan tidak ikut file backup. Setelah restore `.env`, klik **Restart**. Ada juga **Hapus Konfigurasi Global** (konfirmasi ketik `HAPUS`): mengosongkan pengaturan global, perintah kustom, auto-reply global, dan jadwal broadcast — statistik, pengaturan per grup, sesi WhatsApp, dan `.env` tidak dihapus.

> Catatan: jangan menjalankan dua dashboard sekaligus. Tutup dashboard lama dengan **Ctrl+C** di terminal sebelum menjalankan `npm run ui` lagi.

Variabel yang bisa dipakai pada balasan perintah kustom: `{prefix}`, `{sender}`, `{args}`, `{time}`.

Port dashboard bisa diganti lewat `UI_PORT` di `.env`.

### Mode aplikasi bot saja (user-friendly)

Buka **http://localhost:3000/?mode=bot** untuk tampilan ringkas: hanya tombol Start/Stop/Restart, QR, status, dan log. Tab pengaturan lanjutan disembunyikan, tapi masih bisa dibuka lewat tautan **Mode lengkap**.

Di HP, buka alamat tersebut dengan Chrome lalu pilih **Add to Home Screen / Install app**. Ikon **Bot WA** akan muncul di layar utama dan membuka mode ringkas ini. Bot tetap dijalankan oleh Termux/PC di belakang layar — yang dipasang di HP hanyalah tampilan kontrolnya, bukan mesin bot-nya.

### Sambung ulang otomatis & notifikasi

Bila koneksi WhatsApp putus, proses bot mati tak terduga, atau autentikasi gagal, dashboard menjadwalkan penyambungan ulang bertingkat: 5 detik, 15 detik, 30 detik, 1 menit, lalu 2 menit (maksimal 5 percobaan). Status berubah menjadi **Menyambung ulang...** dan log menampilkan percobaan ke berapa. Hitungan direset setelah bot kembali `ready`. Menekan **Stop** membatalkan jadwal dan mereset hitungan; **Start** memulai dari awal.

Matikan lewat toggle **Sambung ulang otomatis** di tab Konfigurasi atau `AUTO_RECONNECT=false` di `.env`. Pada kegagalan autentikasi bot tetap dijalankan ulang agar QR baru muncul — siapkan HP untuk scan.

Notifikasi browser (opsional): klik **Izinkan** di tab Konfigurasi lalu aktifkan sakelar notifikasi. Notifikasi muncul lewat service worker walau dashboard di latar belakang, saat bot terputus maupun saat tersambung kembali. Ini bukan Web Push dari server: notifikasi hanya terkirim selama dashboard/PWA masih terbuka di browser.

## Konfigurasi
Salin `.env.example` menjadi `.env`, lalu ubah sesuai kebutuhan:

```env
BOT_PREFIX=!
OWNER_NUMBER=6281234567890
GROUP_ONLY=false
ALLOWED_GROUPS=
AUTO_RECONNECT=true
```

## Mode grup
Bot merespons pesan di chat pribadi **dan** grup secara default. Di grup, pengirim asli bisa dibaca dari `msg.author` (sedangkan `msg.from` adalah ID grup, berakhir dengan `@g.us`).

- `GROUP_ONLY=true` → bot hanya merespons di grup.
- `ALLOWED_GROUPS` → **fallback lama** untuk grup yang belum punya toggle tersimpan. Pengaturan baru memakai toggle **Izinkan bot** di tab Group; field ini sengaja tidak ditampilkan di dashboard dan tidak ditimpa saat menyimpan Konfigurasi.

Cara mendapatkan ID grup: undang bot ke grup, ketik `!group`. ID grup terlihat di tab Group dan bisa dipilih langsung lewat daftar.

Contoh:

```env
GROUP_ONLY=true
ALLOWED_GROUPS=120363123456789012@g.us,120363987654321098@g.us
```

## Menambah perintah baru
1. Buat file di `src/commands/`, misalnya `sapa.js`:

```js
module.exports = {
  name: 'sapa',
  description: 'Menyapa user',

  async execute(msg, args) {
    await msg.reply('Halo dari perintah baru!');
  },
};
```

2. Daftarkan di `src/commands/index.js`:

```js
const sapa = require('./sapa');

module.exports = {
  // ...perintah lain,
  sapa,
};
```

Perintah otomatis tersedia sebagai `!sapa` dan muncul di `!help` (hanya di chat yang dicakup perintah tersebut).

## Menjalankan di Android (Termux)

Eksperimen tanpa PC tersedia di folder [`termux/`](termux/README.md). Seluruh bahan sudah dikumpulkan dalam satu folder `BotWa`, termasuk APK plugin di `apps/`.

Setelah **Termux** terpasang dan folder project diekstrak ke `~/BotWa`, cukup jalankan satu perintah:

```bash
cd ~/BotWa
bash install.sh
```

Perintah itu otomatis: menginstall dependency, mengisi `.env` dari `.env.phone`, memasang shortcut **Start / Stop / Restart BotWA**, memasang boot script, lalu menyalakan dashboard. APK Termux:Boot dan Termux:Widget akan dibuka installernya bila belum terpasang — tinggal tap **Install**.

Bot + dashboard dijalankan lewat Termux, dengan `AUTO_START_BOT=true` dan `CHROME_PATH` ke Chromium Termux. **Tidak disarankan untuk produksi** — HP bisa mematikan proses, panas, dan boros baterai.

## Catatan penting
- `whatsapp-web.js` adalah library **tidak resmi** dan dapat melanggar Syarat Layanan WhatsApp. Risiko akun terkena pembatasan/ban ada. Gunakan **nomor cadangan khusus bot**, bukan nomor utama.
- Untuk kebutuhan bisnis/produksi yang Stabil dan resmi, gunakan **WhatsApp Business Cloud API** dari Meta.
- Jangan menghapus folder `.wwebjs_auth` jika ingin tetap login tanpa scan QR.

## Struktur folder

```
server.js                    # Dashboard + API
public/                      # Dashboard web & PWA (index.html, styles.css, i18n.js, app.js, sw.js, manifest.webmanifest)
data/
├── custom-commands.json     # Perintah kustom (diedit dari UI)
├── command-scopes.json      # Pilihan tampil perintah bawaan (pribadi/grup/semua)
├── auto-replies.json        # Auto-reply kata kunci (diedit dari UI)
├── settings.json            # Aturan grup, opsi tagall & sambutan (global)
├── group-settings.json      # Izin & pengaturan khusus per grup
├── group-commands.json      # Perintah kustom per grup
├── group-auto-replies.json  # Auto-reply per grup
├── broadcasts.json          # Jadwal broadcast
├── moderation-log.json      # Riwayat moderasi (200 entri terakhir)
├── ai-usage.json            # Pemakaian balasan AI harian per chat
└── stats.json               # Statistik pesan
src/
├── index.js                 # Entry point bot
├── client.js                # Inisialisasi client & event (kirim QR via IPC)
├── config.js                # Konfigurasi dari .env
├── handlers/
│   └── messageHandler.js    # Router pesan, tombol, auto-reply, statistik
├── services/
│   ├── autoReply.js
│   ├── settings.js
│   ├── groupSettings.js
│   ├── groupAccess.js       # Izin bot per grup (fallback ALLOWED_GROUPS lama)
│   ├── groupContent.js      # Perintah & auto-reply per grup
│   ├── moderation.js        # Anti-link & anti-spam grup (hapus pesan + peringatan)
│   ├── effective.js         # Penggabungan pengaturan global + per grup
│   ├── quietHours.js        # Jendela jam tenang (WIB)
│   ├── rateLimit.js         # Jeda perintah, tagall & auto-reply
│   ├── moderationLog.js     # Riwayat audit penghapusan pesan
│   ├── welcome.js           # Sambutan member baru (event group_join)
│   ├── broadcasts.js
│   ├── stats.js
│   └── contact.js
└── commands/
    ├── index.js             # Gabungan perintah bawaan + kustom
    ├── custom.js            # Loader perintah kustom + renderer variabel
    ├── groupCustom.js       # Perintah kustom yang dijalankan di grup tertentu
    ├── help.js
    ├── ping.js
    ├── echo.js
    ├── waktu.js
    ├── group.js
    ├── menu.js              # Menu perintah ringkas
    ├── tagall.js
    ├── stats.js
    ├── admin.js
    └── rules.js
```
