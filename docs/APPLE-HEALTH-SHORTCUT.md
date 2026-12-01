# PULSE Bridge: Apple Health + Apple Calendar in one tap

A web app cannot read Apple Health or Apple Calendar; only iPhone apps and Shortcuts can. Until the native iPhone app
exists ([IOS-ROADMAP.md](IOS-ROADMAP.md)), PULSE uses one shared Shortcut, "PULSE Bridge".

For students it is one tap: Body data or Connections › **Connect** › Add Shortcut › Allow Health and Calendar.
After that it runs every morning and PULSE shows steps, workouts, sleep, heart rate, HRV and Apple Calendar events
(Apple Calendar also contains any Google, school or Outlook calendars added on that iPhone).

Data travels in the part of the link after `#`, which browsers never send to any server. PULSE lists every reading and
event that arrived and saves nothing until the student taps Save. A link not started from PULSE on that device (no tap
on Connect / Sync in the last 30 minutes) is flagged, and its calendar events are only added, never replaced.

## Owner: build it once on your iPhone (about 10 minutes), then share the link

Shortcuts › + › name it "PULSE Bridge". Add, in order:

**Health (today and last night)**
1. Find Health Samples · Type *Steps* · Start Date *is today* → Calculate Statistics *Sum* → Set Variable `steps`.
2. Find Health Samples · Type *Exercise Minutes* · Start Date *is today* → Calculate Statistics *Sum* → Set Variable `exercise`.
3. Find Health Samples · Type *Sleep Analysis* · Value *is Asleep* (or *is not In Bed*) · Start Date *is in the last 1 day* →
   Calculate Statistics *Sum* (Duration, minutes) → Set Variable `sleep`.
4. Find Health Samples · Type *Resting Heart Rate* · Start Date *is in the last 1 day* · Sort *Start Date* Latest First · Limit 1 →
   Get Details of Health Samples *Value* → Set Variable `rhr`.
5. Find Health Samples · Type *Heart Rate Variability* · Start Date *is in the last 1 day* → Calculate Statistics *Average* → Set Variable `hrv`.

**Calendar (next 7 days)**
6. Find Calendar Events · Start Date *is in the next 7 days* · Limit 200.
7. Repeat with Each: Text `{"t":"[Repeat Item › Title]","s":"[Start Date, ISO 8601]","e":"[End Date, ISO 8601]","l":"[Location]"}`.
   End Repeat → Combine Text (Repeat Results) with `,` → Set Variable `events`.

**Send**
8. Text (Current Date in ISO 8601 as `[now]`):
   ```
   {"v":2,"samples":[
     {"m":"steps","v":[steps],"s":"[now]"},
     {"m":"exercise_minutes","v":[exercise],"s":"[now]"},
     {"m":"sleep_minutes","v":[sleep],"s":"[now]"},
     {"m":"resting_heart_rate","v":[rhr],"s":"[now]"},
     {"m":"hrv_sdnn","v":[hrv],"s":"[now]"}],
    "events":[[events]]}
   ```
9. Base64 Encode (Line Breaks: None) → Replace Text `+` with `-` → Replace `/` with `_` → Replace `=` with nothing.
10. URL `https://tooonnnnyyy.github.io/restack/import#d=` + the encoded text → Open URLs.

Run it once to test (PULSE opens and asks "Connect your iPhone data?"). Then share it:
Shortcut › Share › **Copy iCloud Link**, and run on the Mac:
```
gh variable set PULSE_APPLE_SHORTCUT_URL --repo Tooonnnnyyy/restack --body "<iCloud link>"
gh workflow run deploy.yml --repo Tooonnnnyyy/restack
```
Every Connect button in PULSE then opens that link.

**Daily:** Shortcuts › Automation › + › Time of Day 8:00 (or "When my alarm is stopped") › Run Immediately › PULSE Bridge.

## Format
`{"v":2,"samples":[{"m":<metric>,"v":<number>,"s":<ISO start>,"e":<optional ISO end>,"d":<optional device>}],"events":[{"t":<title>,"s":<ISO start>,"e":<ISO end>,"l":<location>}]}`
Metrics: steps, exercise_minutes, sleep_minutes, heart_rate, resting_heart_rate, hrv_sdnn, active_energy, respiratory_rate.
v1 (health only) is still accepted. Code: `web/src/features/health/store.ts` (parseShortcutPayload), `web/src/routes/import.tsx`,
`web/src/features/calendar/sync.ts` (importAppleEvents).

Known limit: an event title containing a double quote breaks the JSON for that run. The native app removes this limit.
