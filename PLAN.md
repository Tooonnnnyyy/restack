# PLAN

Scope (owner, 2026-11-30): turn the PULSE app shown on Base44 into a real, independently deployed system; keep the PULSE
look; borrow the good parts of ReStack; merge DP Breath (one-stop student mental-health hub, Mochi companion, wearables);
run a small model inside the app; connect Google Calendar, Apple Calendar and Apple Watch; push to this repo and merge.

## Decisions (stated as facts)
- Product name is PULSE. The repo stays `restack`; ReStack v1 lives in `legacy/` and at /restack/legacy/restack-v1.html.
- The PULSE Base44 bundle is the design and behaviour source of truth. Pages were ported chunk by chunk (classes and
  copy unchanged); Base44 SDK calls map to `entities.X` with the same signatures.
- Local-first by default: IndexedDB on the device, no sign-up. Cloud mode (Supabase, RLS per user) turns on when the
  publishable URL and key are set. Reason: the agent could not create a cloud project, and local-first keeps health and
  wellbeing data on the device.
- XP, levels, streaks and achievements are derived in TypeScript from facts (xp_events, rest_days); the database stores
  facts only.
- On-device AI: BM25 + rule guardrail always; all-MiniLM-L6-v2 q8 (23 MB) served from the app for semantic search;
  Gemini Nano via the Chrome Prompt API when present. No cloud LLM for wellbeing text.
- Health: Apple Health export.zip streamed in the browser; iPhone Shortcut posts data in the URL fragment with a per-device
  key and a confirm step; camera PPG for no-wearable heart rate; Web Bluetooth for live monitors. A readiness score
  (sleep 45%, HRV 35%, resting HR 20%) shifts the energy curve by at most ±1.5.
- Calendar: Google via Google Identity Services token model (client ID only, no secret, no server); .ics import with
  recurrence expansion; .ics export of the study plan for Apple Calendar.
- Pro: $3/month student price; one 14-day trial per account (trial_grants table in cloud mode); no payment provider yet.
- Delegation: page ports ran on Antigravity (agy, Gemini) with a read-only allow list; Claude wrote the architecture,
  data layer, AI, health, calendar and security parts and reviewed every port.
