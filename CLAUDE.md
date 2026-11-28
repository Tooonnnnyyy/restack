# ReStack - energy-aware planner with no wearable and no paywall (CUSEC BYOB 2026)
Plain HTML + CSS + vanilla JS in one file + Web Speech API (Chrome) + Inter (Google Fonts CDN)

<directory>
.figma/ - local Figma import metadata (gitignored, never upload)
</directory>

<config>
index.html - the whole app: tokens, energy model, scheduler, crash re-plan, XP, Stacky voice agent, views
README.md - how to open, demo script, Figma links
PLAN.md - decisions and assumptions, stated as facts
LESSONS.md - what broke and the rule that came out of it
HANDOFF.md - state for the next agent
.gitignore - keeps .figma/entity_refs.json and .DS_Store out of git
</config>

Laws: one file, no build step, no keys. Every colour and font goes through a :root token.
Design source of truth: Figma file UBO04RHjuqSvWJViH83GS2 (Screens, Components, Live prototype pages).

[PROTOCOL]: Update this header on change, then check CLAUDE.md
