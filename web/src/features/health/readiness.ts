/**
 * [INPUT]: depends on HealthSample rows and PredictionRow from @/features/pulse/model
 * [OUTPUT]: provides computeReadiness(samples, now) and applyBodySignal(rows, readiness)
 * [POS]: body-signal model of web/src/features/health. One readiness number (Oura / Bevel style) from last night's sleep,
 *        HRV against a 14-day baseline and resting heart rate against its baseline; it then shifts the PULSE energy
 *        curve by at most ±1.5 points, scaled by how much body data exists. Pure functions, unit-tested.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { HealthSample } from "@/data/types";
import type { PredictionRow } from "@/features/pulse/model";

export interface Contributor {
  key: "sleep" | "hrv" | "resting";
  label: string;
  value: string;
  score: number;
}

export interface Readiness {
  score: number;
  label: "Push" | "Steady" | "Ease off";
  advice: string;
  contributors: Contributor[];
  confidence: number;
}

const DAY = 864e5;
const avg = (values: number[]) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function split(samples: HealthSample[], metric: HealthSample["metric"], now: Date) {
  const rows = samples.filter((s) => s.metric === metric).map((s) => ({ value: Number(s.value), at: new Date(s.start_at).getTime() }));
  const recent = rows.filter((r) => now.getTime() - r.at <= DAY && r.at <= now.getTime());
  const baseline = rows.filter((r) => now.getTime() - r.at > DAY && now.getTime() - r.at <= 15 * DAY);
  return { recent: recent.map((r) => r.value), baseline: baseline.map((r) => r.value) };
}

export function computeReadiness(samples: HealthSample[], now: Date = new Date()): Readiness | null {
  const contributors: Contributor[] = [];

  const sleep = split(samples, "sleep_minutes", now);
  const lastNight = sleep.recent.length ? Math.max(...sleep.recent) : null;
  if (lastNight != null) {
    contributors.push({
      key: "sleep",
      label: "Sleep",
      value: `${Math.floor(lastNight / 60)}h ${Math.round(lastNight % 60)}m`,
      score: clamp(Math.round(((lastNight - 240) / 240) * 100), 0, 100),
    });
  }

  const hrv = split(samples, "hrv_sdnn", now);
  const hrvNow = avg(hrv.recent);
  const hrvBase = avg(hrv.baseline);
  if (hrvNow != null && hrvBase) {
    const ratio = hrvNow / hrvBase;
    contributors.push({ key: "hrv", label: "HRV vs your normal", value: `${Math.round(hrvNow)} ms`, score: clamp(Math.round(50 + (ratio - 1) * 150), 0, 100) });
  }

  const rhr = split(samples, "resting_heart_rate", now);
  const rhrNow = avg(rhr.recent);
  const rhrBase = avg(rhr.baseline);
  if (rhrNow != null && rhrBase) {
    const delta = rhrNow - rhrBase;
    contributors.push({ key: "resting", label: "Resting heart rate", value: `${Math.round(rhrNow)} bpm`, score: clamp(Math.round(70 - delta * 6), 0, 100) });
  }

  if (!contributors.length) return null;
  const weights: Record<Contributor["key"], number> = { sleep: 0.45, hrv: 0.35, resting: 0.2 };
  const total = contributors.reduce((s, c) => s + weights[c.key], 0);
  const score = Math.round(contributors.reduce((s, c) => s + c.score * weights[c.key], 0) / total);
  const label = score >= 70 ? "Push" : score >= 45 ? "Steady" : "Ease off";
  const advice =
    label === "Push"
      ? "Your body looks recovered. Put the hardest work in your peak window."
      : label === "Steady"
        ? "A normal day. Keep deep work to one or two blocks and take real breaks."
        : "Your body is asking for recovery. Do lighter tasks first and protect tonight's sleep.";
  return { score, label, advice, contributors, confidence: clamp(total, 0.2, 1) };
}

/** Shifts the energy curve toward what the body says: +1.5 at readiness 100, -1.5 at 0, weighted by data coverage. */
export function applyBodySignal(rows: PredictionRow[], readiness: Readiness | null): PredictionRow[] {
  if (!readiness) return rows;
  const shift = ((readiness.score - 55) / 45) * 1.5 * readiness.confidence;
  return rows.map((r) => ({ ...r, predicted_energy: Math.round(clamp(r.predicted_energy + shift, 1, 10) * 10) / 10 }));
}
