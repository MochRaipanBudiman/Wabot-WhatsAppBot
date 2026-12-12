# Menjalankan bot di Android lewat Termux

Ini **eksperimen**, bukan mode produksi. Bot tetap memakai `whatsapp-web.js` + Chromium, jadi di HP bisa berat dan kadang putus. Disarankan Android 13+, RAM 6 GB+, storage kosong 4 GB+, dan HP dibiarkan terisi daya.

**Cara tercepat:** setelah Termux terpasang dan folder `BotWa` diekstrak, jalankan:

```bash
cd ~/BotWa
bash install.sh
```

Satu perintah itu mengurus langkah 2–5 di bawah. Langkah manual tetap ada kalau ingin mengatur sendiri.

## 1. Install aplikasi

- **Termux** — install dari [F-Droid](https://f-droid.org/packages/com.termux/) atau rilis GitHub Termux. **Jangan pakai versi Play Store** (sudah usang).
- **Termux:Widget** (direkomendasikan, untuk tombol shortcut) — dari F-Droid atau rilis GitHub dengan tanda tangan yang sama.
- **Termux:Boot** (opsional, auto-start saat HP menyala) — juga dari F-Droid.

> **Penting soal tanda tangan APK:** Termux utama dan plugin (`Termux:Widget` / `Termux:Boot`) wajib berasal dari sumber tanda tangan yang sama (misal semua dari F-Droid, atau semua build GitHub Debug yang sama). Jika APK dari `apps/` ditolak Android karena konflik tanda tangan, pasang ulang semuanya dari satu sumber yang sama (F-Droid atau GitHub Releases).

Setelah Termux terbuka, jalankan sekali:

```bash
termux-setup-storage
```

## 2. Pindahkan project ke HP

Contoh lewat file ZIP di folder Download:

```bash
pkg install -y unzip
cd ~
unzip /sdcard/Download/BotWa.zip -d BotWa
cd ~/BotWa
```

Kalau ingin tetap login tanpa scan QR, ikut sertakan folder `.wwebjs_auth` dari PC. Folder ini berisi sesi WhatsApp, jadi **jangan dibagikan ke orang lain**.

> Folder `node_modules/` tidak perlu ikut dipindah; akan diinstall ulang di Langkah 3.

## 3. Instalasi

```bash
cd ~/BotWa
bash termux/setup.sh
```

Script ini akan:
- menginstall Node.js, git, dan Chromium,
- menginstall dependensi npm tanpa mengunduh Chromium bawaan Puppeteer,
- mengisi `CHROME_PATH` dan `AUTO_START_BOT=true` di `.env`.

## 4. Menjalankan

```bash
bash termux/start.sh
```

Buka di browser HP:

```
http://127.0.0.1:3000/?mode=bot
```

Alamat ini membuka **tampilan bot saja** (Start/Stop, QR, status, log). Pilih **Add to Home Screen / Install app** di Chrome supaya muncul ikon **Bot WA** di layar utama. Untuk pengaturan lengkap, buka `http://127.0.0.1:3000` tanpa `?mode=bot` atau klik tautan **Mode lengkap**.

Karena `AUTO_START_BOT=true`, bot langsung berjalan. Jika muncul QR, scan lewat WhatsApp → **Perangkat Tertaut**. Tunggu status dashboard menjadi **Bot aktif**.

Dari perangkat lain di Wi-Fi yang sama, buka:

```
http://IP-HP:3000
```

> **Catatan keamanan:** Demi keamanan, akses dari perangkat lain di Wi-Fi diblokir jika `UI_PIN` masih kosong. Atur `UI_PIN` terlebih dahulu lewat dashboard di HP (`127.0.0.1:3000`) pada tab **Konfigurasi** sebelum membuka dari perangkat lain.

Cek IP HP dengan:

```bash
ip -4 addr show wlan0
```

## 5. Tombol shortcut (direkomendasikan)

Pasang **Termux:Widget**, lalu tambahkan tiga tombol ke home screen:

- **Start BotWA** — menyalakan dashboard + bot.
- **Stop BotWA** — menghentikan bot lewat dashboard.
- **Restart BotWA** — merestart bot; kalau dashboard ikut mati, tombol ini menyalakan ulang lewat Start.

Cara menambahnya:

1. Buka aplikasi **Termux:Widget**, tekan **CREATE SHORTCUTS** (atau long-press ikon aplikasinya).
2. Atau long-press area kosong di home screen → **Widget** → **Termux:Widget**.

Script shortcut dipasang otomatis oleh `setup.sh` di:

```
~/.shortcuts/Start BotWA.sh
~/.shortcuts/Stop BotWA.sh
~/.shortcuts/Restart BotWA.sh
```

Kalau belum ada, salin manual:

```bash
cd ~/BotWa
mkdir -p ~/.shortcuts ~/.termux/widget/dynamic_shortcuts
cp termux/shortcuts/*.sh ~/.shortcuts/
cp ~/.shortcuts/*.sh ~/.termux/widget/dynamic_shortcuts/
chmod 700 -R ~/.shortcuts ~/.termux/widget/dynamic_shortcuts
```

**Start** aman dari **dual respond**: kalau bot sudah jalan, dia hanya membuka dashboard. **Stop** dan **Restart** memanggil API dashboard, jadi tidak menyentuh sesi WhatsApp.

## 6. Auto-start setelah HP menyala (eksperimen)

1. Pasang **Termux:Boot** dari F-Droid.
2. Jalankan:

   ```bash
   cd ~/BotWa
   bash termux/install-boot.sh
   ```

3. Di pengaturan Android, matikan battery optimization untuk **Termux** dan **Termux:Boot**, serta izinkan auto-start.
4. Colok charger HP, lalu matikan dan nyalakan lagi. Cek log dengan:

   ```bash
   tail -f ~/BotWa/data/termux-boot.log
   ```

Script boot memakai `termux-wake-lock` dan sesi `tmux`. Namun pada ROM seperti Vivo, `BOOT_COMPLETED` sering diblokir atau proses turunannya ikut dimatikan. **Tombol shortcut di atas lebih bisa diandalkan** daripada auto-start. Tetap saja, ini bukan jaminan 24/7 — HP bisa restart, update, atau kekurangan memori.

## 7. Pengaturan penting

Di dashboard tab **Konfigurasi**:

| Field | Fungsi |
|---|---|
| `CHROME_PATH` | Path Chromium. Di Termux biasanya `$PREFIX/bin/chromium` |
| `CHROME_ARGS` | Argumen tambahan Chromium, pisahkan dengan koma |
| `AUTO_START_BOT` | Di `.env`, `true` = bot langsung jalan saat dashboard dinyalakan |

Kalau Chromium sering crash, coba isi `CHROME_ARGS` di dashboard:

```
--single-process,--no-zygote
```

Lalu klik **Restart**. Kalau malah error, hapus lagi nilainya.

## 8. Troubleshooting

| Masalah | Solusi |
|---|---|
| `chromium: not found` | `pkg install -y x11-repo tur-repo; pkg update -y; pkg install -y chromium`. Di Termux terbaru perintahnya bernama `chromium-browser`, dan itu sudah dideteksi otomatis. |
| Bot tidak mulai / `Chrome/Chromium tidak ditemukan` | Jalankan `bash termux/diagnose.sh`, lalu set `CHROME_PATH` di `.env`. Di Termux terbaru path-nya `$PREFIX/bin/chromium-browser` |
| Error `Creating shared memory in /tmp ... failed` | Script `start.sh` sudah mengarahkan `TMPDIR` ke `$PREFIX/tmp`. Pastikan menjalankan lewat `bash termux/start.sh`, bukan `node server.js` langsung |
| `The browser is already running for ...` | `pkill -f 'src/index.js'; pkill chromium`, lalu Start dari dashboard |
| Bot mati sendiri saat layar mati | Pastikan `termux-wake-lock` aktif dan battery optimization Termux dimatikan |
| HP panas / lemot | Tutup aplikasi lain, colok charger, kurangi grup yang dipantau |
| Dashboard tidak bisa diakses dari HP lain | Pastikan Wi-Fi sama dan buka port 3000; cek IP dengan `ip -4 addr show wlan0` |
| Ingin cek kondisi cepat | `bash termux/diagnose.sh` |

## 9. Batasan

- Tidak se-stabil PC/VPS. Android bisa mematikan proses kapan saja.
- RAM dan baterai terpakai terus selama bot aktif.
- `whatsapp-web.js` tetap library tidak resmi; risiko pembatasan akun tetap ada.
- Untuk pemakaian serius, tetap disarankan mini PC / Raspberry Pi atau WhatsApp Business Cloud API.
