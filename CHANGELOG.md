# Catatan Rilis Beta Penguji — v1.1.0-beta.1

Paket uji untuk penguji eksternal, berbasis v1.0.3 dengan dashboard baru.

- **Dashboard WABOT!** — branding "WABOT!" dengan aksen WhatsApp, sidebar desktop + navigasi bawah seluler, bahasa Indonesia sebagai bahasa utama dengan dukungan Inggris.
- **Perbaikan halaman kosong** — halaman sempat tampil kosong setelah perombakan UI karena ID elemen tidak sinkron dengan `app.js` (tombol tutup sheet, tabel Perintah Teratas & Riwayat Moderasi, tombol Muat ulang statistik). Kini semua ID tersinkron, stylesheet tidak lagi memakai handler inline, dan hash CSP skrip tema diperbarui.
- **Paket bersih** — tanpa sesi (`.wwebjs_auth`), data runtime (`data/`), `.env`, dan `node_modules`. Penguji membuat sesi, data, dan konfigurasi sendiri secara lokal saat pertama dijalankan.

---

# Catatan Update v1.0.3

Versi ini adalah lanjutan dari **v1.0.2**. Fokus utama: menyelaraskan perilaku PIN, menutup race condition saat force-stop, memperketat validasi, dan mengurangi beban polling. Folder ini **tidak menyalin `.wwebjs_auth`**, jadi scan QR sekali kali saat pertama dijalankan.

## Fitur baru
- **Jam tenang (quiet hours)**: atur jendela waktu WIB (boleh melewati tengah malam). Auto-reply dan balasan AI berhenti selama jendela, perintah tetap dilayani, dan broadcast terjadwal ditunda sampai jam tenang berakhir. Bisa diaktifkan/nonaktifkan dari tab **Konfigurasi**.
- **Batas laju & daftar abaikan**: jeda umum antar perintah per pengirim, jeda `!tagall` (default 60 detik), jeda per perintah kustom (kolom opsional di form), dan jeda auto-reply per pengirim (mencegah balasan berulang/loop). Nomor atau JID grup yang diabaikan tidak dihitung, tidak dimoderasi, dan tidak dibalas. Nilai 0 berarti fitur mati.
- **Batas balasan AI per chat per hari** (0 = tanpa batas). Pemakaian disimpan di `data/ai-usage.json`, sehingga batas tetap berlaku setelah restart bot.
- **Statistik lanjutan**: pesan & anggota aktif per grup, perintah terpakai, jumlah pesan dimoderasi, balasan AI sukses/gagal, dan error kirim.
- **Riwayat moderasi**: 200 pesan terakhir yang dihapus otomatis (waktu, grup, pelaku, alasan, kutipan) tampil di tab **Statistik** dan bisa dibersihkan.
- **Pilihan bahasa dashboard (Indonesia / Inggris)**: tombol **EN/ID** di bilah atas mengganti seluruh teks antarmuka tanpa memuat ulang halaman; pilihan disimpan di perangkat. Teks yang muncul belakangan (tabel, toast, status bot) ikut diterjemahkan otomatis.
- **UI dashboard lebih nyaman**: area sentuh tombol diperbesar di ponsel, sudut kartu dan jarak form dirapikan, fokus keyboard terlihat jelas, label tabel seluler ikut diterjemahkan, baris tabel menyorot saat disentuh kursor, dan posisi gulir ke form tidak lagi tertutup bilah atas.
- **Tampilan Android/HP lebih ringkas**: pada layar ponsel bilah atas dipadatkan (tombol Install pindah ke tab Backup), tombol Start/Stop/Restart menjadi tiga kolom selebar layar, kartu tanpa bayangan dengan sudut lebih kecil, navigasi bawah bergaya pil dengan sorotan tab aktif, dan menu Lainnya menjadi daftar satu kolom. Desktop tidak berubah.
- **Pilihan tampil perintah**: setiap perintah kustom kini punya opsi **Tampilkan di** (semua chat / hanya pesan pribadi / hanya grup), dan preset perintah bawaan bisa diatur lewat tombol **Atur** di tab **Pesan Chat**. Pilihan ini langsung memengaruhi `!help` dan apakah perintah dijalankan di chat tersebut; pengaturannya ikut backup/restore.
- **`!help` dinamis per chat**: daftar perintah dan balasan otomatis dibaca ulang setiap kali `!help` dipanggil, sehingga tambah/ubah/hapus auto-reply dari dashboard langsung terlihat. Hanya fitur yang berlaku di chat tersebut yang ditampilkan: perintah khusus grup hanya di grupnya, auto-reply mengikuti cakupan pribadi/grup/target, dan perintah bawaan khusus grup (mis. `!tagall`) tidak muncul di chat pribadi.
- **Balas AI**: pesan yang tidak cocok dengan auto-reply kata kunci dapat dijawab otomatis lewat API AI kompatibel-OpenAI (mis. Z.ai). Base URL, model, API key, cakupan (chat pribadi/grup/semua), dan instruksi sistem diatur dari tab **Pesan Chat**, lengkap dengan tombol **Tes Balasan**. Riwayat 6 pasang pesan terakhir disimpan per chat di memori agar jawaban nyambung; API key disimpan di `data/ai-config.json` dan sengaja tidak ikut backup.
- **Auto-reply & broadcast bergambar**: unggah gambar dari dashboard (JPG/PNG/WEBP/GIF, maks. 4 MB). Auto-reply bisa berupa teks, gambar, atau gambar dengan caption; broadcast mengirim gambar dengan caption. Teks boleh kosong bila gambar diisi. Gambar disimpan di `data/media`, tersedia juga untuk auto-reply per grup, dan dihapus otomatis saat entri atau gambarnya diganti. File gambar tidak ikut dalam backup `.json`.
- **Sambutan member grup baru** lewat event `group_join`: bisa aktif/nonaktif global atau per grup, pesannya bisa dibeda-beda per grup, dan langsung aktif tanpa restart bot.
- Variabel pesan sambutan: `{mention}` (member baru disebut sebagai `@nomor telepon`), `{phone}`, `{sender}`, `{group}`, `{rules}`, `{prefix}`, `{count}`, dan `{time}` (WIB). ID `@lid` diterjemahkan ke nomor telepon sebelum mention. Dedup 10 menit agar tidak dobel kirim saat notifikasi berulang.
- Pengaturan sambutan ikut masuk backup/restore dan tersaring saat restore.
- **Dashboard berpusat pada grup**: tab **Perintah** + **Auto-reply** digabung jadi **Pesan Chat**; tab **Per Grup** jadi **Group** berisi daftar grup yang tinggal diklik.
- Di tab **Group**, izin bot cukup di-toggle per grup (tidak perlu lagi mengisi `ALLOWED_GROUPS` di Konfigurasi). Prefix, aturan, `!tagall`, sambutan, **perintah kustom**, dan **auto-reply** semuanya ada dalam satu panel grup yang sama.
- Perintah kustom & auto-reply sekarang benar-benar per grup: grup A dan grup B bisa punya perintah/balasan berbeda dengan nama/kata kunci yang sama. Keduanya ikut backup/restore.

## Perubahan perilaku
- Izin grup sepenuhnya memakai toggle di tab **Group**. `ALLOWED_GROUPS` di `.env` hanya dipakai sebagai fallback untuk grup yang belum punya toggle tersimpan, dan nilai lamanya sengaja dipertahankan saat Konfigurasi disimpan.
- **`.env` sekarang menjadi sumber kebenaran `UI_PIN`.** PIN dari environment OS tidak lagi mengalahkan PIN yang diubah lewat dashboard. Jika sebelumnya mengandalkan `UI_PIN` dari shell/system, pindahkan nilainya ke `.env`.
- Aset dashboard ikut diblokir untuk akses jarak jauh saat `UI_PIN` belum diatur (sebelumnya hanya API yang diblokir).
- Cookie sesi memakai atribut `Secure` otomatis bila request terdeteksi HTTPS / `X-Forwarded-Proto: https`.

## Keamanan
- Validasi `CHROME_PATH` hanya menerima file browser bernama `chrome`, `chromium`, `chromium-browser`, atau `google-chrome`.
- Perlindungan CSRF berbasis `Origin` untuk request cookie (request dengan header `X-UI-PIN` tetap didukung shortcut Termux).
- Kunci gagal login bersifat progresif: 30s → 60s → 120s → 240s.
- Cooldown 1,5 detik untuk Restart bot dan Kirim uji broadcast.
- Header keamanan ditambahkan: `Content-Security-Policy` (dengan hash untuk skrip tema inline), `X-Content-Type-Options`, `Referrer-Policy`, dan `X-Frame-Options`.
- `.env.phone`, `.env.local`, dan `*.tmp` kini masuk `.gitignore`.
- Skrip Termux kini memakai helper `termux/env.sh` yang membuang `\r` **dan** tanda kutip pembungkus.
- `termux/start-local.sh` tidak lagi memakai `pkill -f` luas; hanya membunuh proses yang `cwd`-nya adalah folder proyek.
- `termux/boot.sh` tidak lagi menyisipkan path ke dalam string perintah tmux.
- `install.sh` tidak memanggil `install-shortcuts.sh` dua kali.

## Stabilitas & bug
- IPC dari child lama diabaikan memakai `childGeneration`, mencegah state/QR/broadcast diubah oleh proses yang sudah diganti.
- Force-stop tidak lagi menganggap proses mati sebelum event `exit`. Jika SIGKILL gagal, Start sengaja diblokir daripada memunculkan dua bot.
- `writeEnvFile()` mempertahankan variabel `.env` di luar daftar yang dikelola dashboard.
- dotenv dimuat dari path absolut project, bukan dari `cwd`, sehingga konsisten bila server dijalankan dari folder lain.
- Restore kini memvalidasi `UI_PORT`, `CHROME_PATH`, `CHROME_ARGS`, dan `BOT_PREFIX` sebelum menulis.
- Validasi ID grup disatukan: PUT, DELETE, dan restore sama-sama menolak JID invalid serta `__proto__`/`constructor`/`prototype`.
- Auto-reply tidak lagi membaca `msg._data.notifyName` (tidak tersedia di `whatsapp-web.js` 1.34); nama tetap di-cache lewat `getContact()`.
- Ringkasan statistik di-cache berdasarkan `mtime`+ukuran file agar polling dashboard 2 detik tidak mem-parse `stats.json` terus-menerus.
- Interval broadcast kini wajib bilangan bulat; UI menambahkan `step="1"`.
- Edit broadcast `once` tidak lagi memotong detik/timezone: nilai asli dipertahankan bila jam yang ditampilkan tidak diubah.
- `package.json.main` tidak dipakai untuk menjalankan bot; tetap `server.js` sebagai entry dashboard.
- Script `npm stop` ditambahkan untuk menghentikan proses yang mendengar `UI_PORT`.

## Tes
- Snapshot tes kini mengembalikan `process.env` persis seperti semula.
- Tes memulai rangkaian API dengan `UI_PIN` bersih agar deterministik.
- Regresi baru: prioritas PIN `.env`, validasi grup, CSRF origin, restore invalid, interval desimal, sambutan member baru (mention, dedup, override grup, `@lid` → nomor), dan perintah/auto-reply per grup lewat API + handler pesan.

## Catatan dependensi
- `npm audit` masih melaporkan kerentanan transitif pada rantai `whatsapp-web.js@1.34.8 → puppeteer`. Belum ada rilis yang lebih baru; audit menyarankan downgrade ke `1.34.2`, tetapi tidak diterapkan di v1.0.3 karena berpotensi menimbulkan regresi. Evaluasi downgrade hanya di staging.

## Riwayat
- **30 November 2026** — v1.0.2 (lihat bawah).
- **30 November 2026** — v1.0.3 dibuat sebagai folder terpisah; sesi WhatsApp sengaja tidak disalin.
- **2 Desember 2026** — v1.0.3 ditambahi jam tenang, batas laju & daftar abaikan, batas AI harian, statistik lanjutan, dan riwayat moderasi.
- **30 November 2026** — v1.0.3 ditambahi sambutan member grup baru (global & per grup).
- **30 November 2026** — v1.0.3 dashboard dirombak jadi tab Pesan Chat + Group; izin, perintah, dan auto-reply dikelola per grup.

---

# Catatan Update v1.0.2

Versi ini adalah lanjutan dari **v1.0.1** (package.json sebelumnya masih `1.0.0`). Fokus utama: perbaikan bug hasil audit, stabilitas bot, keamanan dashboard, dan kerapian PWA.

## Keamanan
- Rate-limit login tidak bisa lagi dilewati lewat header `X-UI-PIN`.
- Cookie rusak (mis. `botwa_session=%`) tidak lagi menyebabkan error 500.
- `UI_PIN` dari environment variable tidak lagi diabaikan saat `.env` ada.
- File backup tidak lagi membocorkan PIN dashboard dalam bentuk plaintext.
- Sesi login dan riwayat gagal login dibersihkan otomatis.
- Validasi ID grup/target diperbaiki (menolak kunci `__proto__`/`constructor` dan JID acak).

## Stabilitas bot
- Handler pesan WhatsApp dibungkus `catch` agar `msg.reply()` yang gagal tidak menghentikan proses.
- Error disk (ENOSPC/permission) tidak lagi mematikan server/bot.
- Status bot tidak lagi "tampak berjalan" jika `spawn` gagal.
- Force-stop tidak lagi menganggap proses mati sebelum benar-benar mati.
- QR lama tidak bisa muncul lagi setelah bot `ready`.
- Statistik hasil restore tidak lagi ditimpa oleh bot.

## Broadcast & auto-reply
- Broadcast `once` bisa diaktifkan/dijalankan ulang setelah selesai.
- Kegagaran sebagian target kini dicatat dan di-retry, tidak dianggap sukses penuh.
- Masa tunggu broadcast diperpanjang agar tidak terkirim dua kali untuk grup banyak.
- Edit broadcast ke grup yang hilang tidak lagi diam-diam berubah menjadi "Semua grup".

## Tampilan & PWA
- Auto-scroll log bisa dimatikan dengan menggulir ke atas; tombol "Ke Bawah" tetap ada.
- Saat server tidak terjangkau, dashboard menampilkan pesan offline, bukan tampilan seolah sudah login.
- PIN yang baru diubah langsung memunculkan gerbang login.
- Service Worker hanya meng-cache aset dashboard resmi (tidak meng-cache halaman 404).

## Lain-lain
- `.env` ditulis secara atomik (tmp + rename) agar tidak korup saat crash.
- `termux/start.sh` membaca `UI_PORT` dari `.env` (tidak lagi hard-coded 3000).
- `termux/setup.sh` tidak lagi menimpa `AUTO_START_BOT` yang sudah diatur.
- README diperbarui: minimal Node.js 18 (Express 5).
- `package.json` versi dinaikkan ke **1.0.2**.
- Tes regresi ditambahkan untuk perbaikan di atas.

## Riwayat deploy
- **2 Desember 2026** — v1.0.3 (auto-reconnect, notifikasi browser, hapus konfigurasi global) di-deploy ke perangkat ADB `3412625839000V0` (V2111).
  - `npm test`: **13/13 lulus** di PC maupun di Termux/HP.
  - Checksum MD5 66 file aplikasi PC ↔ HP identik.
  - `data/*.json` dan `.env` di HP tidak berubah (diverifikasi terhadap backup pra-deploy).
  - Dashboard di-restart; status `ready`, sesi WhatsApp dipakai ulang (tanpa scan QR), 5 grup tersinkron.
- **30 November 2026** — versi v1.0.2 di-deploy ke perangkat ADB `3412625839000V0` (V2111).
  - `npm test`: **6/6 lulus** di PC maupun di Termux/HP.
  - Shortcut Termux:Widget dan `~/.termux/boot/botwa.sh` dipasang ulang.
  - Hash SHA-256 seluruh file aplikasi PC ↔ HP identik.
  - Data, `.env`, sesi WhatsApp, dan `node_modules` dipertahankan.
  - Status setelah deploy: `ready`, 5 grup tersinkron.
  - Perbaikan terverifikasi langsung: `Cookie: botwa_session=%` kini mengembalikan HTTP 200 (sebelumnya 500).
