# HANDOFF

State on 2026-11-30 (branch pulse-system, merged to main via PR):
- PULSE runs local-first at https://tooonnnnyyy.github.io/restack/ (GitHub Pages, workflow deploy).
- Ported from Base44: shell + auth, dashboard, schedule, tasks, companion, boost, energy, energy profile, workload,
  insights, achievements. New: Breathe (DP Breath), Body data, Connections, Pro, Shortcut import.
- Owner-only switches: Google Calendar client ID and the Supabase cloud project (docs/OWNER-SETUP.md).
- Not done: payments, iPhone companion app (HealthKit + Apple Foundation Models), migrating local data to cloud,
  multilingual model, cross-device sync without cloud mode.
- Local Supabase (Docker) was used to test RLS: owner isolation, entitlement guard and token-secret hiding all passed.
