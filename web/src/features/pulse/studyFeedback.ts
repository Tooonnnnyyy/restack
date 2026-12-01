/**
 * [INPUT]: depends on the TaskFeedback type
 * [OUTPUT]: provides estimateAccuracy (how far logged time drifts from estimates, per course) and completionByEnergy
 * [POS]: insight math of web/src/features/pulse, ported 1:1 from studyFeedback-dpLCzwNJ.js.
 *        Minified exports: n=estimateAccuracy t=completionByEnergy
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { TaskFeedback } from "@/data/types";

const median = (values: number[]) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const MIN_SESSIONS = 2;

export interface EstimateAccuracy {
  key: string;
  sessions: number;
  percent: number;
  longer: boolean;
  message: string;
  caveat: string;
}

export function estimateAccuracy(feedback: Partial<TaskFeedback>[] = []): EstimateAccuracy | null {
  const usable = feedback.filter(
    (f) => Number(f.minutes_spent) > 0 && Number(f.estimated_minutes) > 0 && (f.course || f.task_title),
  );
  if (usable.length < MIN_SESSIONS) return null;
  const groups = new Map<string, Partial<TaskFeedback>[]>();
  for (const f of usable) {
    const key = f.course || "your tasks";
    groups.set(key, [...(groups.get(key) || []), f]);
  }
  let best: Omit<EstimateAccuracy, "message" | "caveat"> | null = null;
  for (const [key, rows] of groups) {
    if (rows.length < MIN_SESSIONS) continue;
    const ratio = median(rows.map((r) => (r.minutes_spent as number) / (r.estimated_minutes as number)));
    if (ratio == null || !Number.isFinite(ratio)) continue;
    const drift = ratio - 1;
    if (Math.abs(drift) < 0.15) continue;
    if (!best || rows.length > best.sessions) {
      best = { key, sessions: rows.length, percent: Math.round(Math.abs(drift) * 100), longer: drift > 0 };
    }
  }
  if (!best) return null;
  return {
    ...best,
    message: `Your previous ${best.key} sessions have generally taken about ${best.percent}% ${best.longer ? "longer" : "shorter"} than estimated (${best.sessions} logged sessions). Consider ${best.longer ? "allocating a little more time" : "trimming the estimate"} for similar work.`,
    caveat: "Based only on sessions you logged yourself — an observed pattern, not a guarantee.",
  };
}

const BAND_LABELS = { low: "low energy", mid: "moderate energy", high: "high energy" } as const;
type Band = keyof typeof BAND_LABELS;

export interface CompletionBand {
  band: Band;
  label: string;
  sessions: number;
  done: number;
  rate: number;
}

export function completionByEnergy(feedback: Partial<TaskFeedback>[] = []) {
  const usable = feedback.filter((f) => typeof f.energy_before === "number" && typeof f.completed === "boolean");
  if (usable.length < 3) return null;
  const bands: Record<Band, Partial<TaskFeedback>[]> = { low: [], mid: [], high: [] };
  for (const f of usable) {
    const e = f.energy_before as number;
    bands[e <= 4 ? "low" : e <= 7 ? "mid" : "high"].push(f);
  }
  const rows: CompletionBand[] = (["low", "mid", "high"] as Band[])
    .filter((b) => bands[b].length)
    .map((band) => {
      const rows = bands[band];
      const done = rows.filter((f) => f.completed).length;
      return { band, label: BAND_LABELS[band], sessions: rows.length, done, rate: done / rows.length };
    });
  return {
    rows,
    enough: rows.some((r) => r.sessions >= 2),
    caveat: "Observed from the sessions you logged. Small samples can look clearer than they are.",
  };
}
