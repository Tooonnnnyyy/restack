# Owner setup: two optional switches

PULSE works fully without either: it runs local-first, data stays in the browser, and the site deploys from this repo.
These two switches need the owner's own accounts, so an agent cannot flip them.

## 1. Google Calendar (one approval left)
State 2026-11-30: Google Cloud is at its project limit. "Default Gemini Project" already hosts the Quick Capture sign-in
and "My First Project" hosts ideamap's, so neither can be renamed to PULSE. "Planning With AI" has no sign-in set up and
fits; the Calendar API is enabled in "Default Gemini Project" only (harmless, free).
Steps (in "Planning With AI", or a new project after a quota increase):
1. Google Auth Platform › Get started: app name PULSE, support email yours, audience External, contact email yours.
2. Data access › add scope `https://www.googleapis.com/auth/calendar.events`; Audience › add test users.
3. APIs › enable Google Calendar API. Clients › Create client › Web application; JavaScript origins
   `https://tooonnnnyyy.github.io` and `http://localhost:5173`.
4. `gh variable set PULSE_GOOGLE_CLIENT_ID --repo Tooonnnnyyy/restack --body "<client id>"` then
   `gh workflow run deploy.yml --repo Tooonnnnyyy/restack`.
Until Google verifies the app, only listed test users can connect (up to 100).

## 2. Apple Health + Apple Calendar link
Build the PULSE Bridge Shortcut once and set `PULSE_APPLE_SHORTCUT_URL`: [APPLE-HEALTH-SHORTCUT.md](APPLE-HEALTH-SHORTCUT.md).

## 3. Cloud sync across devices (Supabase, free tier)
Creating the cloud project was blocked for the agent, so it needs your OK or your click.
1. Create a free project named `pulse` in region `ca-central-1` (Supabase dashboard, org "Tooonnnnyyy's Org").
   Blocked 2026-11-30: the Supabase org is at its 2 free projects (quick-capture, Career OS). Options: pause one, upgrade, or move PULSE to Neon (free).
2. Apply the migrations: `npx supabase@3.4.0 link --project-ref <ref>` then `npx supabase@3.4.0 db push`.
3. Authentication › Sign In / Providers: turn on "Allow anonymous sign-ins"; optional Google provider.
4. Set the public values (never the service key):
   ```
   gh variable set PULSE_SUPABASE_URL --repo Tooonnnnyyy/restack --body "https://<ref>.supabase.co"
   gh variable set PULSE_SUPABASE_PUBLISHABLE_KEY --repo Tooonnnnyyy/restack --body "sb_publishable_..."
   ```
   The next deploy switches PULSE to cloud mode (accounts, row-level security per user). Local-mode data is not migrated
   automatically yet.
