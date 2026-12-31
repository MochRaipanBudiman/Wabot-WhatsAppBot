# WABOT! Android Native App — Cook Run

## Brief
"@100x-cook selesaikan tanpa ada yang tertinggal, langsung test bug sampai selesai."

Aplikasi Android native Kotlin untuk WABOT WhatsApp Bot. Semua fitur dashboard web
dibawa ke native: perintah kustom, auto-reply, balasan AI, broadcast terjadwal,
grup, statistik, pengaturan, backup, update otomatis.

## Context
- Proyek web (Node.js) sudah ada di root repo, dengan dashboard PWA
- `android-app/` sudah ada: skeleton Gradle, engine JaWa, MessageRouter, 5 tab UI kerangka
- Owner ingin: full Kotlin, semua fitur, minSdk 28, targetSdk 35, package com.wabot.app,
  CI GitHub Actions, update otomatis dari GitHub Releases

## Modifiers
- Mode: cook
- Grind: yes

## Product List (asks)

### Fitur inti (dari brief owner)
1. **Login PIN** — layar masuk dengan PIN, disimpan di DataStore. Cek: buka app → layar PIN → masukkan → masuk.
2. **Dashboard** — status bot (Aktif/Mati/Menyala), tombol Start/Stop/Restart, KPI cards. Cek: klik Start → status berubah.
3. **QR pairing** — tampilkan QR native saat menunggu scan. Cek: start bot → QR muncul → scan → terhubung.
4. **Perintah kustom** — daftar + form tambah/edit/hapus (nama, deskripsi, balasan, scope, cooldown). Cek: tambah perintah → muncul di daftar → hapus.
5. **Auto-reply** — daftar + form (kata kunci, mode cocok, balasan, gambar opsional). Cek: tambah auto-reply → muncul → toggle on/off.
6. **Balasan AI** — form API OpenAI-compatible (model, base URL, key, system prompt) + tes balasan. Cek: isi form → tes → respons muncul.
7. **Broadcast** — daftar + form (nama, target, jenis jadwal, pesan, gambar). Cek: tambah broadcast → muncul di daftar.
8. **Grup** — daftar grup dari bot + toggle izin + pengaturan per grup (prefix, aturan, sambutan, moderasi, admin-only). Cek: pilih grup → settings muncul → simpan.
9. **Statistik** — KPI (total, hari ini, pengirim, grup), grafik 14 hari, pengirim teratas, perintah teratas, riwayat moderasi. Cek: buka tab → data muncul.
10. **Pengaturan** — prefix, owner, jam tenang, moderasi (anti-link/spam), cooldown, sambutan, notifikasi. Cek: ubah → simpan → baca ulang.
11. **Backup & restore** — ekspor/impor JSON via SAF. Cek: ekspor → file muncul → impor → data kembali.
12. **Update otomatis** — cek GitHub Releases, banner update, install APK. Cek: cek update → "sudah terbaru" atau banner.
13. **Tema gelap/terang** — toggle manual + ikut sistem. Cek: toggle → warna berubah.
14. **Bahasa ID/EN** — string resources. Cek: ganti bahasa → label berubah.
15. **Foreground service** — bot tetap hidup saat app di background. Cek: minimize app → notifikasi tetap ada.
16. **Notifikasi** — status bot (terhubung/terputus) via notifikasi Android. Cek: putuskan koneksi → notifikasi muncul.
17. **Boot receiver** — bot start otomatis saat boot (opsional, sesuai auto-start). Cek: reboot → bot jalan lagi.
18. **Empty states** — setiap layar kosong punya pesan + langkah berikutnya. Cek: hapus semua data → pesan muncul.
19. **Error states** — input salah, gagal simpan, koneksi putus → pesan jelas. Cek: input kosong → pesan error.
20. **CI GitHub Actions** — build APK per tag, attach ke Release. Cek: push tag → workflow jalan → APK terlampir.

### From product list (general quality)
21. **Stranger test** — clone dari git, build dari README, main job jalan. Cek: ikutin README kata per kata.
22. **Keyboard only** — semua form bisa diisi tanpa mouse. Cek: tab saja, isi form.
23. **Text larger** — UI tidak pecah saat font diperbesar. Cek: set font 150% → layout tetap.
24. **Color readable** — kontras teks cukup. Cek: mode terang + gelap → teks terbaca.
25. **Quick enough** — tidak ada screen yang freeze. Cek: buka tiap tab → < 1 detik.
26. **Data persists** — data tetap setelah restart app. Cek: tambah perintah → force close → buka lagi → masih ada.
27. **No dead ends** — setiap tombol melakukan sesuatu. Cek: klik semua tombol → tidak ada yang diam.

## Assumptions
- Tidak ada akun/login server: semua data lokal di perangkat
- WhatsApp engine pakai JaWa (sudah dipilih, Java 21, Android-friendly)
- Gambar auto-reply/broadcast dari galeri via SAF (Storage Access Framework)
- Tidak ada Play Store: distribusi via APK langsung + GitHub Releases
- Update checker pakai GitHub API publik (tanpa token)

## Judge focus
- Could a stranger use this today with nobody to help? What would they get stuck on?
