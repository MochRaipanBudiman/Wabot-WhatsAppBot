# WABOT! Android Cook Run — State

## Stage
Stage 1: Core — build the riskiest slice (bot engine + router + QR pairing)

## Next
Ask #1: Login PIN screen
Ask #2: Dashboard with real bot status
Ask #3: QR pairing display
Ask #4: Commands CRUD
Ask #5: Auto-reply CRUD
Ask #6: AI reply form
Ask #7: Broadcast CRUD
Ask #8: Groups screen
Ask #9: Stats screen
Ask #10: Settings screen
Ask #11: Backup/restore
Ask #12: Update checker UI
Ask #13: Theme toggle
Ask #14: Language toggle
Ask #15: Foreground service wired
Ask #16: Notifications
Ask #17: Boot receiver
Ask #18: Empty states
Ask #19: Error states
Ask #20: CI workflow

## Open risks
- JaWa library maturity (pre-1.0, breaking changes possible)
- Android 15 foreground service rules (dataSync type, battery)
- QR display in Compose (need ZXing or similar)
- Room database schema evolution (version 1 now, migrations later)
- GitHub API rate limit (60 req/hour unauthenticated)

## Decisions
- Engine: JaWa 0.0.8 (io.github.jochris) — chosen over Cobalt/whatsappweb4j (Java 25, D8 issues)
- UI: Jetpack Compose + Material 3 — modern, declarative, matches web dashboard feel
- DI: Hilt — standard for Android, works with Compose
- Storage: Room (structured data) + DataStore (prefs/PIN) — standard split
- Images: SAF (Storage Access Framework) — no permission needed, works on all Android versions
