# PULSE

Study with the energy you actually have.

PULSE is a student planner that schedules work around your real energy: a 10-second check-in, a predicted energy curve,
"what should I work on now?", your real calendar, Apple Watch body data, and the DP Breath self-care hub with a small AI
model that runs inside the app. It started as ReStack at CUSEC BYOB 2026 (tracks Glow Up × Take My Money), was shown
on Base44 as PULSE, and is now its own system in this repo.

- Live app: https://tooonnnnyyy.github.io/restack/
- All asset links (Figma, Base44 reference, DP Breath, hackathon pages): [docs/ASSETS.md](docs/ASSETS.md)

## What works
| Area | What it does |
|---|---|
| Energy | Check-ins (energy and focus 1-5), a predicted hourly curve from chronotype and day-part ratings, nudged by check-ins and by body data |
| Plan | Tasks with course, type, demand, duration, deadline; "what should I work on now?" scoring against free calendar windows; step breakdown; workload and deadline clusters; insights from logged sessions |
| Calendar | Google Calendar in and out (browser-only OAuth), any .ics import with recurring classes (Apple Calendar, iCloud, Outlook, school portals), one-tap export of the study plan to Apple Calendar |
| Body | Apple Health / Apple Watch import (export.zip, streamed in the browser), iPhone Shortcut daily sync, 30-second camera heart-rate scan (no wearable), Bluetooth heart-rate monitors; a readiness score that shifts the energy curve |
| Breathe (DP Breath) | Guided breathing (box, cyclic sighing, 4-7-8, coherent) with mood before/after, a sourced self-care library (sleep, focus/ADHD, anxiety, low mood, burnout, body, support), crisis lines always one tap away |
| On-device AI | "Ask PULSE" semantic search with a 23 MB model bundled in the app; Companion chat that turns plain words into tasks and check-ins; Gemini Nano phrasing on Chrome 148+. Nothing you type is sent to a cloud model. See [docs/ON-DEVICE-AI.md](docs/ON-DEVICE-AI.md) |
| Game layer | XP, levels, streaks with rest days, weekly target, achievements |
| Pro | Free vs Pro at $3/month for students; one-time 14-day trial (no payments wired yet) |

## How it runs
- **Local-first (default, live site):** no sign-up; data lives in the browser's IndexedDB on that device.
- **Cloud mode (optional):** set the Supabase URL and publishable key and the same app uses Postgres with row-level
  security per user, anonymous or email accounts, and the migrations in `supabase/migrations`. Owner steps:
  [docs/OWNER-SETUP.md](docs/OWNER-SETUP.md).

Stack: React 19 + TypeScript + Vite 8 + Tailwind 3 (PULSE design tokens) + TanStack Router + Radix/shadcn + recharts +
Transformers.js 4 (ONNX Runtime Web) + Supabase (optional). Deploys to GitHub Pages from `.github/workflows/deploy.yml`.

## Develop
```
cd web
npm install
npm run model        # fetches the on-device model into web/public (gitignored)
npm run dev          # http://localhost:5173
npx vitest run
npm run build
```
Optional `web/.env.local` (see `web/.env.example`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`,
`VITE_GOOGLE_CLIENT_ID`. Local Supabase: `npx supabase@3.4.0 start` (Docker).

## Map
- `web/` the app ([web/CLAUDE.md](web/CLAUDE.md))
- `supabase/` schema, row-level security, migrations ([supabase/CLAUDE.md](supabase/CLAUDE.md))
- `docs/` research, owner setup, Shortcut guide, assets
- `legacy/restack-v1/` the hackathon single-file app

PULSE offers general wellbeing information, not medical advice. In Canada, call or text 9-8-8 any time.
