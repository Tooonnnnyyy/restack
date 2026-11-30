/**
 * [INPUT]: depends on @supabase/supabase-js; reads VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
 * [OUTPUT]: provides the single shared Supabase client and functionsUrl()
 * [POS]: transport root of web/src/data. entities.ts, auth.tsx and every integration talk to the backend through this client.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!url || !key) {
  throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Copy web/.env.example to web/.env.local.");
}

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** Public base URL of the Edge Functions, used for links that leave the app (webcal feeds, iOS Shortcut). */
export function functionsUrl(name: string) {
  return `${url!.replace(/\/$/, "")}/functions/v1/${name}`;
}
