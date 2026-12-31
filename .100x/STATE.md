# WABOT! Android Cook Run — State

## Stage
Stage 2: Build — first full version

## Next
Ask #1: Login PIN screen ✅ (placeholder in WabotApp.kt)
Ask #2: Dashboard with real bot status ✅ (DashboardScreen.kt wired to ViewModel)
Ask #3: QR pairing display — TODO
Ask #4: Commands CRUD — TODO
Ask #5: Auto-reply CRUD — TODO
Ask #6: AI reply form — TODO
Ask #7: Broadcast CRUD — TODO
Ask #8: Groups screen — TODO
Ask #9: Stats screen — TODO
Ask #10: Settings screen — TODO
Ask #11: Backup/restore — TODO
Ask #12: Update checker UI — TODO
Ask #13: Theme toggle — TODO
Ask #14: Language toggle — TODO
Ask #15: Foreground service wired — TODO
Ask #16: Notifications — TODO
Ask #17: Boot receiver — TODO
Ask #18: Empty states — TODO
Ask #19: Error states — TODO
Ask #20: CI workflow — TODO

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
- ViewModel: DashboardViewModel wired to BotEngine + WabotDatabase via Hilt
