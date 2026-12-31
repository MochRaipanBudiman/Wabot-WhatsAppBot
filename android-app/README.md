# WABOT! Android Native App

Aplikasi Android native (Kotlin + Jetpack Compose) untuk WABOT WhatsApp Bot.
UI 100% native, tanpa WebView — bot engine berjalan di dalam proses app.

## Fitur
- Login PIN, status bot, Start/Stop/Restart
- QR pairing native (scan pakai HP lain)
- Perintah kustom, auto-reply, balasan AI
- Broadcast terjadwal (harian/interval/sekaligus)
- Pengaturan grup (izin, prefix, aturan, sambutan, moderasi)
- Statistik (KPI, grafik 14 hari, pengirim teratas)
- Pengaturan global (jam tenang, moderasi, cooldown)
- Backup & restore JSON
- Update otomatis dari GitHub Releases
- Foreground service: bot tetap hidup saat app di background

## Struktur
```
app/src/main/java/com/wabot/app/
 ├─ ui/          # Layar Compose + tema + navigasi
 ├─ bot/         # Koneksi WhatsApp (Baileys-style via Java/Kotlin lib) + router
 ├─ data/        # Room, DataStore, repositori, backup
 ├─ domain/      # Use case
 └─ update/      # UpdateChecker GitHub Releases
```

## Build
```bash
./gradlew assembleDebug   # APK debug
./gradlew assembleRelease # APK release (butuh keystore)
```
