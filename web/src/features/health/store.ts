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

const METRICS: HealthMetric[] = ["heart_rate", "resting_heart_rate", "hrv_sdnn", "sleep_minutes", "steps", "active_energy", "respiratory_rate", "exercise_minutes"];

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
 *   https://<app>/import#d=<base64url of {"v":2,"samples":[{"m":"steps","v":8432,"s":"2026-11-30T00:00:00-05:00"}],
 *                                          "events":[{"t":"CHM 1321 Lecture","s":"...","e":"...","l":"STEM"}]}>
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
  exercise_minutes: "min",
};

export interface BridgeEvent {
  title: string;
  start_time: string;
  end_time: string;
  location: string | null;
  external_id: string;
}

export interface BridgePayload {
  samples: NewSample[];
  events: BridgeEvent[];
}

/**
 * Reads the Apple bridge Shortcut payload (v1: health only, v2: health + Apple Calendar events).
 * One shared iCloud Shortcut works for everyone, so there is no per-device key; instead the import page always shows
 * what arrived and saves nothing until the student confirms.
 */
export function parseShortcutPayload(hash: string): BridgePayload {
  const encoded = new URLSearchParams(hash.replace(/^#/, "")).get("d");
  if (!encoded) return { samples: [], events: [] };
  const padded = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const json = new TextDecoder().decode(Uint8Array.from(atob(padded + "===".slice((padded.length + 3) % 4)), (c) => c.charCodeAt(0)));
  const payload = JSON.parse(json) as {
    v?: number;
    samples?: { m: string; v: number | string; s: string; e?: string; d?: string }[];
    events?: { t?: string; s: string; e?: string; l?: string; id?: string }[];
  };
  if ((payload.v !== 1 && payload.v !== 2) || !Array.isArray(payload.samples)) throw new Error("Unknown Shortcut format.");
  const samples = payload.samples
    .filter((s) => METRICS.includes(s.m as HealthMetric) && Number.isFinite(Number(s.v)) && !Number.isNaN(Date.parse(s.s)))
    .slice(0, 5000)
    .map((s) => ({
      metric: s.m as HealthMetric,
      value: Math.round(Number(s.v) * 10) / 10,
      unit: UNITS[s.m as HealthMetric],
      start_at: new Date(s.s).toISOString(),
      end_at: s.e && !Number.isNaN(Date.parse(s.e)) ? new Date(s.e).toISOString() : null,
      source: "ios_shortcut",
      device: s.d ? String(s.d).slice(0, 60) : null,
    }));
  const events = (payload.events ?? [])
    .filter((e) => !Number.isNaN(Date.parse(e.s)))
    .slice(0, 500)
    .map((e) => {
      const start = new Date(e.s);
      const end = e.e && !Number.isNaN(Date.parse(e.e)) ? new Date(e.e) : new Date(start.getTime() + 60 * 6e4);
      const title = String(e.t ?? "Busy").slice(0, 120);
      return { title, start_time: start.toISOString(), end_time: end.toISOString(), location: e.l ? String(e.l).slice(0, 120) : null, external_id: e.id ?? `${title}@${start.toISOString()}` };
    });
  return { samples, events };
}
