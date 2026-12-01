/**
 * [INPUT]: reads window.location and Vite import.meta.env.BASE_URL
 * [OUTPUT]: provides sanitizeReturnTo, getReturnTo, returnToSearch
 * [POS]: post-auth redirect helper of web/src/components/auth, ported from index-CAfsxMoy.js (ud/dd/md); used by all auth pages
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
const AUTH_PATHS = new Set(["/login", "/register", "/forgot-password", "/reset-password"]);

const STRIPPED_PARAMS = [
  "access_token",
  "clear_access_token",
  "app_id",
  "app_base_url",
  "functions_version",
  "from_url",
  "returnTo",
];

export function sanitizeReturnTo(raw: string | null | undefined): string {
  if (!raw || typeof window === "undefined") return "/";
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return "/";
    for (const key of STRIPPED_PARAMS) url.searchParams.delete(key);

    const base = import.meta.env.BASE_URL.replace(/\/$/, "");
    let pathname = url.pathname;
    if (base && (pathname === base || pathname.startsWith(`${base}/`))) {
      pathname = pathname.slice(base.length) || "/";
    }

    if (AUTH_PATHS.has(pathname.replace(/\/+$/, "") || "/")) return "/";
    const path = pathname + url.search;
    return !path.startsWith("/") || path.startsWith("//") || path.includes("\\") ? "/" : path;
  } catch {
    return "/";
  }
}

export function getReturnTo(search?: string): string {
  if (typeof window === "undefined") return "/";
  const params = new URLSearchParams(search ?? window.location.search);
  return sanitizeReturnTo(params.get("returnTo") || params.get("from_url"));
}

export function returnToSearch(returnTo: string): { returnTo?: string } {
  return returnTo && returnTo !== "/" ? { returnTo } : {};
}
