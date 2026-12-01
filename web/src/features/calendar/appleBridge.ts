/**
 * [INPUT]: reads VITE_APPLE_SHORTCUT_URL (the shared iCloud link of the "PULSE Bridge" Shortcut)
 * [OUTPUT]: provides APPLE_BRIDGE_URL, appleBridgeReady, isIPhone(), APPLE_BRIDGE_GUIDE
 * [POS]: the one-tap Apple connection of PULSE until the native iPhone app exists (docs/IOS-ROADMAP.md). The Shortcut
 *        reads Apple Health and Apple Calendar on the phone and opens /import with the data in the URL fragment.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
export const APPLE_BRIDGE_URL = (import.meta.env.VITE_APPLE_SHORTCUT_URL as string | undefined) || null;
export const appleBridgeReady = !!APPLE_BRIDGE_URL;
export const APPLE_BRIDGE_GUIDE = "https://github.com/Tooonnnnyyy/restack/blob/main/docs/APPLE-HEALTH-SHORTCUT.md";
export const isIPhone = () => typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);

const STARTED_KEY = "pulse:bridge:started";

/** Called when the student taps Connect / Sync in PULSE; an import within 30 minutes counts as started by them. */
export function markBridgeStarted() {
  try {
    localStorage.setItem(STARTED_KEY, String(Date.now()));
  } catch {
    /* storage blocked: the import page will treat the next link as unverified */
  }
}

export function bridgeStartedRecently() {
  try {
    const at = Number(localStorage.getItem(STARTED_KEY) ?? 0);
    return Date.now() - at < 30 * 6e4;
  } catch {
    return false;
  }
}
