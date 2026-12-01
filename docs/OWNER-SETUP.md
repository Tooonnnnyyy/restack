# Owner setup: optional switches

PULSE works fully without either: it runs local-first, data stays in the browser, and the site deploys from this repo.
These switches need the owner's own accounts.

## 1. Google Calendar (done 2026-12-01)
Google Cloud project "Planning With AI" (`planning-with-ai-b8d87`) hosts the PULSE sign-in. Other projects stay
untouched: "Default Gemini Project" hosts Quick Capture, "My First Project" hosts ideamap.
- Google Auth Platform: app PULSE, audience External, status Testing.
- Data access: scope `https://www.googleapis.com/auth/calendar.events`.
- Test users: the owner's Google account. Add more under Audience › Test users (100 maximum until Google verifies the app).
- Client "PULSE web" (Web application). JavaScript origins `https://tooonnnnyyy.github.io` and `http://localhost:5173`.
  Its client ID is public and lives in the repository variable `PULSE_GOOGLE_CLIENT_ID`. PULSE uses the browser token
  model, so the client secret is never used or stored.
- Google Calendar API is enabled in "Planning With AI".
To let any student connect: Audience › Publish app, then Verification Center (Google reviews sensitive scopes).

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
