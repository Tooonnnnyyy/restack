/**
 * [INPUT]: depends on @supabase/supabase-js; reads VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
 * [OUTPUT]: provides `supabase` (the shared client, or null in local mode), `isCloud` and functionsUrl()
 * [POS]: transport root of web/src/data. Cloud mode exists only when both env values are set; otherwise PULSE runs
 *        local-first (IndexedDB, see ./local.ts) and nothing leaves the device.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

export const isCloud = supabase !== null;

/** Public URL of an Edge Function (webcal feeds, the iOS Shortcut endpoint). Cloud mode only. */
export function functionsUrl(name: string) {
  if (!url) throw new Error("Edge functions need cloud mode (VITE_SUPABASE_URL).");
  return `${url.replace(/\/$/, "")}/functions/v1/${name}`;
}
