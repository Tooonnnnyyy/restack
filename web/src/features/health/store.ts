/**
 * [INPUT]: depends on entities.HealthSample, awardXp, NewSample from ./appleHealth, computeReadiness from ./readiness
 * [OUTPUT]: provides loadSamples(days), saveSamples(rows), loadReadiness(), parseShortcutPayload(hash), SHORTCUT_FORMAT
 * [POS]: I/O half of web/src/features/health. Every source (Apple Health export, iPhone Shortcut link, camera scan,
 *        Bluetooth monitor) writes through saveSamples, which de-duplicates on (metric, start_at, source).
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { entities } from "@/data/entities";
import type { HealthMetric, HealthSample } from "@/data/types";
import { awardXp, todayKey } from "@/features/gamification/xp";
import type { NewSample } from "./appleHealth";
import { computeReadiness } from "./readiness";

const METRICS: HealthMetric[] = ["heart_rate", "resting_heart_rate", "hrv_sdnn", "sleep_minutes", "steps", "active_energy", "respiratory_rate"];

export async function loadSamples(days = 30): Promise<HealthSample[]> {
  const since = new Date(Date.now() - days * 864e5).toISOString();
  return entities.HealthSample.filter({ start_at: { $gte: since } }, { sort: "start_at", limit: 5000 });
}

export async function loadReadiness() {
  return computeReadiness(await loadSamples(16));
}

/** Inserts samples that are not stored yet. Returns how many were new. */
export async function saveSamples(rows: NewSample[]) {
  if (!rows.length) return 0;
  const oldest = rows.reduce((min, r) => (r.start_at < min ? r.start_at : min), rows[0].start_at);
  const existing = await entities.HealthSample.filter({ start_at: { $gte: oldest } }, { limit: 20000 });
  const seen = new Set(existing.map((s) => `${s.metric}|${new Date(s.start_at).toISOString()}|${s.source}`));
  const fresh = rows.filter((r) => {
    const key = `${r.metric}|${new Date(r.start_at).toISOString()}|${r.source}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  for (let i = 0; i < fresh.length; i += 500) await entities.HealthSample.bulkCreate(fresh.slice(i, i + 500));
  if (fresh.length) await awardXp("health_sync", { sourceId: `health-${todayKey()}` });
  return fresh.length;
}

/**
 * iPhone Shortcut format (URL fragment, never sent to a server):
 *   https://<app>/import#d=<base64url of {"v":1,"k":"<shortcut key>","samples":[{"m":"heart_rate","v":62,"s":"2026-11-30T07:00:00-05:00"}]}>
 */
export const SHORTCUT_FORMAT = { version: 1, metrics: METRICS };

const UNITS: Record<HealthMetric, string> = {
  heart_rate: "bpm",
  resting_heart_rate: "bpm",
  hrv_sdnn: "ms",
  sleep_minutes: "min",
  steps: "count",
  active_energy: "kcal",
  respiratory_rate: "breaths/min",
};

const KEY_STORAGE = "pulse:shortcut-key";

/** Per-device pairing key the Shortcut must send back, so a random link cannot write data into this device. */
export function shortcutKey() {
  let key = localStorage.getItem(KEY_STORAGE);
  if (!key) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(KEY_STORAGE, key);
  }
  return key;
}

export function parseShortcutPayload(hash: string): NewSample[] {
  const encoded = new URLSearchParams(hash.replace(/^#/, "")).get("d");
  if (!encoded) return [];
  const json = new TextDecoder().decode(Uint8Array.from(atob(encoded.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
  const payload = JSON.parse(json) as { v?: number; k?: string; samples?: { m: string; v: number; s: string; e?: string; d?: string }[] };
  if (payload.v !== 1 || !Array.isArray(payload.samples)) throw new Error("Unknown Shortcut format.");
  if (!payload.k || payload.k !== localStorage.getItem(KEY_STORAGE)) {
    throw new Error("This link is not paired with this device. Copy your Shortcut key from Body data into the Shortcut.");
  }
  return payload.samples
    .filter((s) => METRICS.includes(s.m as HealthMetric) && Number.isFinite(Number(s.v)) && !Number.isNaN(Date.parse(s.s)))
    .slice(0, 5000)
    .map((s) => ({
      metric: s.m as HealthMetric,
      value: Number(s.v),
      unit: UNITS[s.m as HealthMetric],
      start_at: new Date(s.s).toISOString(),
      end_at: s.e && !Number.isNaN(Date.parse(s.e)) ? new Date(s.e).toISOString() : null,
      source: "ios_shortcut",
      device: s.d ? String(s.d).slice(0, 60) : null,
    }));
}
