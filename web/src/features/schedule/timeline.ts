/**
 * [INPUT]: depends on clamp/isSameDay/nearestPrediction/PredictionRow from @/features/pulse/model,
 *          FreeWindow from @/features/pulse/recommendation, EnergyCheckIn from @/data/types
 * [OUTPUT]: provides EVENT_TYPES, eventTypeMeta, ENERGY_BANDS, ENERGY_BAND_ORDER, energyToScore, energyBand,
 *           hourlyEnergy, hourDate, checkInsAtHour, windowAtHour
 * [POS]: pure timeline math and style maps of web/src/features/schedule, ported 1:1 from timeline-rajODuvF.js
 *        (minified exports: a=hourDate c=windowAtHour i=checkInsAtHour l=EVENT_TYPES n=ENERGY_BANDS o=energyToScore
 *        r=energyBand s=hourlyEnergy t=ENERGY_BAND_ORDER u=eventTypeMeta). Sibling timelineOpenWindows.tsx holds the card.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { EnergyCheckIn } from "@/data/types";
import { clamp, isSameDay, nearestPrediction, type PredictionRow } from "@/features/pulse/model";
import type { FreeWindow } from "@/features/pulse/recommendation";

/* ------------------------------------------------------------- event types --- */
export interface EventTypeMeta {
  value: string;
  label: string;
  dot: string;
  chip: string;
  block: string;
}

export const EVENT_TYPES: EventTypeMeta[] = [
  { value: "class", label: "Class", dot: "bg-blue-500", chip: "bg-blue-50 text-blue-700", block: "bg-blue-50 border-blue-500" },
  {
    value: "study",
    label: "Study",
    dot: "bg-lavender",
    chip: "bg-lavender-tint text-[#6D28D9]",
    block: "bg-lavender-tint border-lavender",
  },
  { value: "club", label: "Club", dot: "bg-pink-500", chip: "bg-pink-50 text-pink-700", block: "bg-pink-50 border-pink-500" },
  { value: "sport", label: "Sport", dot: "bg-teal", chip: "bg-teal-tint text-teal", block: "bg-teal-tint border-teal" },
  { value: "work", label: "Work", dot: "bg-amber-500", chip: "bg-amber-50 text-amber-800", block: "bg-amber-50 border-amber-500" },
  {
    value: "personal",
    label: "Personal",
    dot: "bg-slate-400",
    chip: "bg-slate-100 text-slate-700",
    block: "bg-slate-100 border-slate-400",
  },
  { value: "exam", label: "Exam", dot: "bg-rose-500", chip: "bg-rose-50 text-rose-700", block: "bg-rose-50 border-rose-500" },
];

export const eventTypeMeta = (value: string | null | undefined): EventTypeMeta =>
  EVENT_TYPES.find((item) => item.value === value) || EVENT_TYPES[0];

/* ------------------------------------------------------------ energy bands --- */
export type EnergyBandKey = "low" | "mid" | "high";

export interface EnergyBandMeta {
  key: EnergyBandKey;
  label: string;
  range: string;
  cell: string;
  dot: string;
}

export const ENERGY_BANDS: Record<EnergyBandKey, EnergyBandMeta> = {
  low: { key: "low", label: "Low", range: "10–35", cell: "bg-energy-low text-energy-low-ink", dot: "bg-energy-low" },
  mid: {
    key: "mid",
    label: "Moderate",
    range: "36–65",
    cell: "bg-energy-mid text-energy-mid-ink",
    dot: "bg-energy-mid",
  },
  high: {
    key: "high",
    label: "High",
    range: "66–100",
    cell: "bg-energy-high text-energy-high-ink",
    dot: "bg-energy-high",
  },
};

export const ENERGY_BAND_ORDER: EnergyBandKey[] = ["low", "mid", "high"];

export const energyToScore = (value: number | null | undefined): number | null =>
  value == null ? null : Math.round(clamp(value, 1, 10) * 10);

export const energyBand = (value: number | null | undefined): EnergyBandKey =>
  value == null ? "mid" : value <= 3.5 ? "low" : value <= 6.5 ? "mid" : "high";

/* ----------------------------------------------------------- hour queries --- */
export interface HourlyEnergySlot {
  hour: number;
  value: number | null;
  score: number | null;
  band: EnergyBandKey;
}

export function hourlyEnergy(
  predictions: PredictionRow[] = [],
  { start = 7, end = 21 }: { start?: number; end?: number } = {},
): HourlyEnergySlot[] {
  const slots: HourlyEnergySlot[] = [];
  for (let hour = start; hour < end; hour += 1) {
    const value = nearestPrediction(predictions, hour);
    slots.push({ hour, value, score: energyToScore(value), band: energyBand(value) });
  }
  return slots;
}

export function hourDate(day: Date | string | number, hour: number): Date {
  const date = new Date(day);
  date.setHours(hour, 0, 0, 0);
  return date;
}

export function checkInsAtHour(
  checkIns: EnergyCheckIn[] = [],
  day: Date | string | number,
  hour: number,
): EnergyCheckIn[] {
  return checkIns
    .filter((entry) => {
      const recorded = new Date(entry.recorded_at);
      return isSameDay(recorded, day) && recorded.getHours() === hour;
    })
    .sort((a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime());
}

export function windowAtHour(
  windows: FreeWindow[] = [],
  day: Date | string | number,
  hour: number,
): FreeWindow | null {
  const target = hourDate(day, hour);
  return windows.find((win) => new Date(win.start) <= target && new Date(win.end) > target) ?? null;
}
