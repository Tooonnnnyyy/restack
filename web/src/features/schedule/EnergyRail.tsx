/**
 * [INPUT]: depends on BatteryFull/BatteryLow/BatteryMedium from lucide-react, cn from @/lib/utils,
 *          formatHour from @/lib/format, checkInEnergy5/isSameDay/nearestPrediction/PredictionRow from @/features/pulse/model,
 *          ENERGY_BANDS/ENERGY_BAND_ORDER/EnergyBandKey/checkInsAtHour/energyToScore/hourlyEnergy from ./timeline,
 *          EnergyCheckIn from @/data/types
 * [OUTPUT]: provides EnergyRail, EnergyRailProps, EnergyLegend, and EnergyLegendProps
 * [POS]: hourly energy band rail and legend of web/src/features/schedule, ported 1:1 from schedule-DOKhKzRk.js (Fe, Ie);
 *        rendered alongside DayTimeline and inside WeekTimeline.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { BatteryFull, BatteryLow, BatteryMedium } from "lucide-react";
import type { EnergyCheckIn } from "@/data/types";
import { checkInEnergy5, isSameDay, nearestPrediction, type PredictionRow } from "@/features/pulse/model";
import { formatHour } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  checkInsAtHour,
  ENERGY_BAND_ORDER,
  ENERGY_BANDS,
  type EnergyBandKey,
  energyToScore,
  hourlyEnergy,
} from "./timeline";

const BAND_ICONS: Record<EnergyBandKey, typeof BatteryLow> = {
  low: BatteryLow,
  mid: BatteryMedium,
  high: BatteryFull,
};

export interface EnergyRailProps {
  rows?: PredictionRow[];
  checkIns?: EnergyCheckIn[];
  day?: Date;
  now?: Date;
  selectedHour?: number;
  onSelect?: (hour: number) => void;
  startHour?: number;
  endHour?: number;
  hourHeight?: number;
  compact?: boolean;
}

export function EnergyRail({
  rows = [],
  checkIns = [],
  day = new Date(),
  now = new Date(),
  selectedHour,
  onSelect,
  startHour = 7,
  endHour = 21,
  hourHeight = 52,
  compact = false,
}: EnergyRailProps) {
  const slots = hourlyEnergy(rows, { start: startHour, end: endHour });
  const isToday = isSameDay(day, now);
  const nowTop = isToday ? (now.getHours() + now.getMinutes() / 60 - startHour) * hourHeight : null;
  const nowScore = isToday ? energyToScore(nearestPrediction(rows, now.getHours())) : null;
  const totalHeight = slots.length * hourHeight;

  return (
    <div className={cn("relative shrink-0", compact ? "w-full" : "w-[70px]")}>
      <div className="flex flex-col overflow-hidden rounded-xl border border-border/70">
        {slots.map((slot) => {
          const bandMeta = ENERGY_BANDS[slot.band];
          const BandIcon = BAND_ICONS[slot.band];
          const isSelected = selectedHour === slot.hour;
          const latestCheckIn = checkInsAtHour(checkIns, day, slot.hour)[0];
          const checkInScore = latestCheckIn ? checkInEnergy5(latestCheckIn) : null;

          return (
            <button
              key={slot.hour}
              type="button"
              onClick={() => onSelect?.(slot.hour)}
              aria-pressed={isSelected}
              aria-label={`${formatHour(slot.hour)}: predicted energy ${slot.score} of 100, ${bandMeta.label}${checkInScore ? `, your check-in ${checkInScore} of 5` : ""}`}
              className={cn(
                "group relative flex items-center justify-between gap-1 border-b border-white/70 px-1.5 text-left transition-colors duration-500 last:border-b-0",
                bandMeta.cell,
                isSelected && "z-10 ring-2 ring-inset ring-primary/70",
                !onSelect && "cursor-default",
              )}
              style={{ height: hourHeight }}
            >
              <BandIcon className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
              <span
                className={cn(
                  "text-[10px] font-bold tabular-nums transition-opacity",
                  isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
                )}
              >
                {slot.score}
              </span>
              {checkInScore && (
                <span
                  className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-card px-1 text-[9px] font-bold text-primary ring-1 ring-primary/30"
                  title={`Your check-in: ${checkInScore}/5`}
                >
                  {checkInScore}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {nowTop != null && nowTop >= 0 && nowTop < totalHeight && (
        <div className="pointer-events-none absolute inset-x-0 z-20" style={{ top: nowTop }}>
          <div className="border-t-2 border-primary" />
          <span className="absolute -top-[7px] right-0 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold leading-none text-primary-foreground">
            Now{nowScore == null ? "" : ` ${nowScore}`}
          </span>
        </div>
      )}
    </div>
  );
}

export interface EnergyLegendProps {
  className?: string;
}

export function EnergyLegend({ className }: EnergyLegendProps) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground", className)}>
      {ENERGY_BAND_ORDER.map((bandKey) => {
        const bandMeta = ENERGY_BANDS[bandKey];
        const BandIcon = BAND_ICONS[bandKey];
        return (
          <li key={bandKey} className="inline-flex items-center gap-1.5">
            <span className={cn("grid h-4 w-4 place-items-center rounded", bandMeta.cell)}>
              <BandIcon className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
            <span className="font-medium text-primary">{bandMeta.label}</span>
            <span className="tabular-nums opacity-70">{bandMeta.range}</span>
          </li>
        );
      })}
      <li className="inline-flex items-center gap-1.5">
        <span className="grid h-4 w-4 place-items-center rounded-full bg-card text-[8px] font-bold text-primary ring-1 ring-primary/30">
          4
        </span>
        your check-in
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span className="h-0.5 w-4 rounded bg-primary" /> now
      </li>
    </ul>
  );
}
