/**
 * [INPUT]: depends on Google Identity Services (accounts.google.com/gsi/client) and the Calendar REST API v3;
 *          reads VITE_GOOGLE_CLIENT_ID (a public OAuth Web client ID, not a secret)
 * [OUTPUT]: provides googleCalendarConfigured, requestGoogleAccess(), listGoogleEvents(from, to), addGoogleEvent(item)
 * [POS]: Google Calendar bridge of web/src/features/calendar. The browser talks to Google directly with a short-lived
 *        token (token model, no client secret, no PULSE server in the middle). Scope: calendar.events.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { ExportItem } from "./ics";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

export const googleCalendarConfigured = !!CLIENT_ID;

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}
interface GoogleOAuth {
  initTokenClient(config: { client_id: string; scope: string; callback: (r: TokenResponse) => void; error_callback?: (e: { message?: string }) => void }): {
    requestAccessToken(options?: { prompt?: string }): void;
  };
}

let gis: Promise<GoogleOAuth> | null = null;
function loadGis(): Promise<GoogleOAuth> {
  if (gis) return gis;
  gis = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      const oauth = (window as unknown as { google?: { accounts?: { oauth2?: GoogleOAuth } } }).google?.accounts?.oauth2;
      if (oauth) resolve(oauth);
      else reject(new Error("Google sign-in did not load."));
    };
    script.onerror = () => reject(new Error("Could not reach Google. Check your connection."));
    document.head.appendChild(script);
  });
  return gis;
}

let token: { value: string; expiresAt: number } | null = null;

/** Opens Google's consent popup the first time; later calls refresh silently while the Google session lasts. */
export async function requestGoogleAccess(interactive = true): Promise<string> {
  if (!CLIENT_ID) throw new Error("Google Calendar is not set up for this copy of PULSE yet.");
  if (token && token.expiresAt > Date.now() + 60_000) return token.value;
  const oauth = await loadGis();
  return new Promise((resolve, reject) => {
    const client = oauth.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: (r) => {
        if (!r.access_token) return reject(new Error(r.error || "Google access was not granted."));
        token = { value: r.access_token, expiresAt: Date.now() + (r.expires_in ?? 3600) * 1000 };
        resolve(r.access_token);
      },
      error_callback: (e) => reject(new Error(e.message || "Google sign-in was closed.")),
    });
    client.requestAccessToken({ prompt: interactive ? "" : "none" });
  });
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const accessToken = await requestGoogleAccess();
  const response = await fetch(url, { ...init, headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" } });
  if (response.status === 401) token = null;
  if (!response.ok) throw new Error(`Google Calendar error ${response.status}`);
  return response.json() as Promise<T>;
}

interface GoogleEvent {
  id: string;
  summary?: string;
  location?: string;
  description?: string;
  status?: string;
  transparency?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
}

export async function listGoogleEvents(from: Date, to: Date) {
  const params = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "500" });
  const data = await call<{ items: GoogleEvent[] }>(`${API}?${params}`);
  return data.items
    .filter((e) => e.status !== "cancelled" && e.transparency !== "transparent")
    .map((e) => {
      const allDay = !e.start.dateTime;
      const start = new Date(e.start.dateTime ?? `${e.start.date}T00:00:00`);
      const end = new Date(e.end.dateTime ?? `${e.end.date}T00:00:00`);
      const title = e.summary || "Busy";
      return {
        title,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        all_day: allDay,
        location: e.location ?? null,
        notes: e.description ? e.description.slice(0, 500) : null,
        event_type: /\b(lecture|tutorial|lab|seminar|class)\b/i.test(title) ? "class" : "personal",
        external_id: e.id,
        source: "google" as const,
      };
    });
}

export async function addGoogleEvent(item: ExportItem) {
  return call<{ id: string; htmlLink: string }>(API, {
    method: "POST",
    body: JSON.stringify({
      summary: item.title,
      description: item.description,
      start: { dateTime: item.start.toISOString() },
      end: { dateTime: item.end.toISOString() },
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 10 }] },
    }),
  });
}
