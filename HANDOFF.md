# HANDOFF

State on 2026-11-30 (branch pulse-system, merged to main via PR):
- PULSE runs local-first at https://tooonnnnyyy.github.io/restack/ (GitHub Pages, workflow deploy).
- Ported from Base44: shell + auth, dashboard, schedule, tasks, companion, boost, energy, energy profile, workload,
  insights, achievements. New: Breathe (DP Breath), Body data, Connections, Pro, Shortcut import.
- Owner-only switches: the Apple Shortcut link and the Supabase cloud project (docs/OWNER-SETUP.md).
- Not done: payments, iPhone companion app (HealthKit + Apple Foundation Models), migrating local data to cloud,
  multilingual model, cross-device sync without cloud mode.
- Local Supabase (Docker) was used to test RLS: owner isolation, entitlement guard and token-secret hiding all passed.

Update 2026-11-30 evening:
- Companion rebuilt as an acting agent (features/companion/agent.ts): what now, plan (accept with "yes"), what's due,
  I'm crashing (re-plan), status, greeting snapshot; keyword intents plus on-device embedding intents.
- Connections and Body data lead with one-tap Connect buttons; file imports moved under "Other ways".
- Apple Health + Apple Calendar arrive through the PULSE Bridge Shortcut (payload v2). Needs the owner to build it once
  and set PULSE_APPLE_SHORTCUT_URL. Google Calendar needs the OAuth client (docs/OWNER-SETUP.md).
- Native iPhone app is blocked on Xcode: docs/IOS-ROADMAP.md.

Update 2026-12-01:
- Google Calendar is live: OAuth client "PULSE web" in Google Cloud project "Planning With AI", variable
  PULSE_GOOGLE_CLIENT_ID set, Pages redeployed. Only listed test users can connect until the app is published and verified.
- Still owner-only: the PULSE Bridge Shortcut (iPhone) and the cloud database (Supabase free limit).
