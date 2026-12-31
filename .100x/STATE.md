# WABOT! Android Cook Run — State

## Stage
Stage 4: Polish & verification — all screens built, CI configured

## Next
- Remaining: Foreground service wired, notifications, boot receiver, theme toggle, language toggle, update checker UI, settings persistence to DataStore, stats data wiring
- All 6 tabs have dedicated screens with forms and CRUD operations
- APK builds successfully (debug, 80MB)
- 10/10 unit tests pass
- CI workflow configured

## Open risks
- JaWa library maturity (pre-1.0, breaking changes possible)
- Android 15 foreground service rules (dataSync type, battery)
- QR display in Compose (ZXing added)
- Room database schema evolution (version 1 now, migrations later)
- GitHub API rate limit (60 req/hour unauthenticated)

## Decisions
- Engine: JaWa 0.0.8 (io.github.jochris) — chosen over Cobalt/whatsappweb4j (Java 25, D8 issues)
- UI: Jetpack Compose + Material 3 — modern, declarative, matches web dashboard feel
- DI: Hilt — standard for Android, works with Compose
- Storage: Room (structured data) + DataStore (prefs/PIN) — standard split
- Images: SAF (Storage Access Framework) — no permission needed, works on all Android versions
- ViewModel: DashboardViewModel wired to BotEngine + WabotDatabase via Hilt
- Screens: All 6 tabs have dedicated screens with forms and CRUD operations
- CI: GitHub Actions builds APK on tag push, attaches to Release
