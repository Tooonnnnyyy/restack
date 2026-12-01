# Owner setup: two optional switches

PULSE works fully without either: it runs local-first, data stays in the browser, and the site deploys from this repo.
These two switches need the owner's own accounts, so an agent cannot flip them.

## 1. Google Calendar (about 3 minutes)
1. https://console.cloud.google.com/apis/library/calendar-json.googleapis.com › create a project "PULSE" › Enable.
2. https://console.cloud.google.com/auth/overview › Get started › app name "PULSE", External, your email.
   Audience › add yourself (and testers) as test users. Data access › add scope `.../auth/calendar.events`.
3. https://console.cloud.google.com/auth/clients › Create client › Web application.
   Authorized JavaScript origins: `https://tooonnnnyyy.github.io` and `http://localhost:5173`. No redirect URI needed.
4. Copy the Client ID (public, not a secret) and run:
   ```
   gh variable set PULSE_GOOGLE_CLIENT_ID --repo Tooonnnnyyy/restack --body "<client id>"
   ```
   The next deploy turns on "Connect Google Calendar". For local dev put it in `web/.env.local` as `VITE_GOOGLE_CLIENT_ID`.

## 2. Cloud sync across devices (Supabase, free tier)
Creating the cloud project was blocked for the agent, so it needs your OK or your click.
1. Create a free project named `pulse` in region `ca-central-1` (Supabase dashboard, org "Tooonnnnyyy's Org").
   Free tier note: the org already has 2 active projects; pause one or upgrade if creation is refused.
2. Apply the migrations: `npx supabase@3.4.0 link --project-ref <ref>` then `npx supabase@3.4.0 db push`.
3. Authentication › Sign In / Providers: turn on "Allow anonymous sign-ins"; optional Google provider.
4. Set the public values (never the service key):
   ```
   gh variable set PULSE_SUPABASE_URL --repo Tooonnnnyyy/restack --body "https://<ref>.supabase.co"
   gh variable set PULSE_SUPABASE_PUBLISHABLE_KEY --repo Tooonnnnyyy/restack --body "sb_publishable_..."
   ```
   The next deploy switches PULSE to cloud mode (accounts, row-level security per user). Local-mode data is not migrated
   automatically yet.
