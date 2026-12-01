# PULSE - energy-aware study planner with body data, calendars and an on-device self-care hub
React 19.3 + TypeScript 5.9 + Vite 8.4 + Tailwind 3.4 + TanStack Router 1.170 + Radix/shadcn + recharts 3.11 + Transformers.js 4.3 + Supabase JS 2.119 (optional cloud) + GitHub Pages

<directory>
web/ - the app (src: data, features, routes, components; scripts: model fetch)
supabase/ - Postgres schema, row-level security, migrations for cloud mode (1 subdirectory: migrations)
docs/ - market research, on-device AI decision, owner setup, Apple Health Shortcut, asset links
legacy/restack-v1/ - archived hackathon single-file app and its Base44 prompt
.github/workflows/ - GitHub Pages deploy (tests, build, SPA fallback)
.port/ - gitignored PULSE Base44 bundle used as the porting reference
</directory>

<config>
README.md - what PULSE is, what works, how to run it
PLAN.md - decisions stated as facts
HANDOFF.md - state for the next agent
LESSONS.md - what broke and the rule that came out of it
.gitignore - env files, build output, model files, .port
</config>

Laws: the PULSE Base44 look is the design source of truth (tokens in web/src/index.css); data access only through
web/src/data/entities.ts; wellbeing text never goes to a cloud model by default; exact dependency versions.

[PROTOCOL]: Update this header on change, then check CLAUDE.md
