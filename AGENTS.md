# AGENTS.md — Wabot-WhatsAppBot

## Ringkasan & Stack Teknologi
- Bahasa: JavaScript (Node.js)
- Framework: Express (dashboard), whatsapp-web.js (mesin bot)
- Build tool: npm (tanpa build step)
- Database: file JSON di `data/` (settings, stats, group-settings, ai-config)

## Struktur Folder Utama
- `server.js`: server dashboard + API + bot engine
- `src/`: logika bot (client.js, commands/)
- `public/`: dashboard statis (index.html, styles.css, app.js, i18n.js, PWA)
- `scripts/`: utilitas (stop.js)
- `data/`: data runtime (tidak di-commit)
- `test/`: pengujian

## File Konfigurasi Terdeteksi
- `package.json`, `package-lock.json`, `README.md`, `CHANGELOG.md`, `.env` (tidak di-commit), `public/manifest.webmanifest`, `public/sw.js`

## Perintah Penting
- Install: `npm install`
- Run: `npm start` / `npm run ui` (dashboard di port UI_PORT, default 3000)
- Test: `npm test`
- Stop: `npm run stop`

## Skill Global yang Relevan
- Periksa folder skill: /home/moch-raipan-budiman/data/AI SKILL/Skill
- Pilih skill sesuai jenis tugas (debugging, refactor, frontend, backend, database, devops, security, testing, dll.)

## Konvensi Penulisan Kode
- JavaScript modern (ES modules di src/, CommonJS di server.js).
- Icon SVG dashboard: viewBox 24, stroke 2, stroke-linecap/linejoin round.
- Tombol: pola `.btn` + varian (primary/ghost/danger/warn/info) + `small` untuk aksi tabel.
- Teks statis baru: tambah entri terjemahan di `public/i18n.js`.

---

Sumber aturan global: /home/moch-raipan-budiman/data/AI SKILL/GLOBAL_AGENTS.md
Folder skill global: /home/moch-raipan-budiman/data/AI SKILL/Skill

## Penggunaan Skill
- Sebelum mengerjakan tugas, selalu periksa daftar skill yang tersedia di folder `skills`.
- Jika ada skill yang relevan dengan permintaan pengguna, baca file `SKILL.md` milik skill tersebut terlebih dahulu dan ikuti langkah-langkahnya.
- Jika tidak yakin, sebutkan skill mana yang sedang dipakai sebelum mulai mengedit kode atau menjalankan perintah.

## Gaya Komunikasi
- Gunakan Bahasa Indonesia yang jelas, ringkas, dan langsung ke solusi/perintah yang bisa dijalankan.

## Alur Kerja & Verifikasi
- Baca file dan struktur folder terkait sebelum mengedit kode; jangan menebak path atau isi file.
- Fokus hanya pada skop yang diminta; jangan mengubah bagian lain yang tidak relevan.
- Setelah melakukan perubahan, jalankan verifikasi singkat (test/build/lint/cek syntax) jika tersedia.

## Keamanan
- Jangan menjalankan perintah destruktif (misalnya `rm -rf`, reset Git, atau menimpa config penting) tanpa konfirmasi.
- Jangan menampilkan atau menuliskan isi API key, token, atau file `.env` ke output.
