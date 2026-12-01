# iPhone app roadmap (blocked on Xcode)

Status 2026-11-30: this Mac has only the Command Line Tools; Xcode (about 15 GB) does not fit. Everything below waits
for a Mac with Xcode. The web app already works on iPhone, and the PULSE Bridge Shortcut covers Apple Health and Apple
Calendar meanwhile ([APPLE-HEALTH-SHORTCUT.md](APPLE-HEALTH-SHORTCUT.md)).

## Why a native app
| Need | Web today | Native app |
|---|---|---|
| Apple Health (steps, workouts, sleep, HR, HRV) | Shortcut once a day, student confirms | HealthKit permission once; background delivery all day |
| Apple Calendar | Shortcut, next 7 days | EventKit permission once; live, and can write study blocks back |
| Google Calendar on iPhone | Browser OAuth (needs the Google client ID) | Read through EventKit if the account is on the phone |
| Companion model | 23 MB MiniLM in the browser; Gemini Nano on Chrome | Apple Foundation Models (about 3B, free, offline, iOS 26+) |
| Reminders before peak windows | none | Local notifications |

## Plan (in order)
1. **Wrap the web app** with Capacitor (keeps one codebase): `npm i @capacitor/core @capacitor/ios`, `npx cap add ios`.
   Bundle `web/dist`; keep IndexedDB local-first.
2. **HealthKit bridge**: a Capacitor health plugin (or a small Swift plugin) reading stepCount, appleExerciseTime,
   sleepAnalysis, heartRate, restingHeartRate, heartRateVariabilitySDNN, activeEnergyBurned. Map them to
   `NewSample` and call the existing `saveSamples()` (`web/src/features/health/store.ts`). Add HKObserverQuery
   background delivery so data arrives without opening the app.
3. **EventKit bridge**: read events for the next 14 days into `importAppleEvents()`; write PULSE study blocks to a
   "PULSE" calendar (replaces the .ics export).
4. **Companion on Apple Foundation Models**: implement the same `CompanionBrainResponse` contract as
   `web/src/features/companion/brain.ts`, with guided generation for task and check-in drafts.
5. **Ship**: free provisioning installs on your own iPhone for 7 days at a time; TestFlight and the App Store need the
   Apple Developer Program (US$99/year, your decision).

## Files to reuse
- Data contract: `web/src/data/types.ts`, `web/src/data/entities.ts` (local and cloud repositories).
- Health model: `web/src/features/health/readiness.ts` (readiness score -> energy curve).
- Shortcut payload and import page: `web/src/features/health/store.ts`, `web/src/routes/import.tsx`.
- Figma iPhone 17 Pro screens: https://www.figma.com/design/UBO04RHjuqSvWJViH83GS2
