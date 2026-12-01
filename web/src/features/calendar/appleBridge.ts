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
