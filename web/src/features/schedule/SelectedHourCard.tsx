/**
 * [INPUT]: depends on ArrowRight/BatteryCharging/History/Lock/X from lucide-react, Button from @/components/ui/button,
 *          cn from @/lib/utils, formatHour/formatLongDate/formatMinutes from @/lib/format,
 *          checkInEnergy5/ENERGY_LABELS/nearestPrediction/PredictionRow from @/features/pulse/model,
 *          FreeWindow/rankTasks from @/features/pulse/recommendation,
 *          checkInsAtHour/ENERGY_BANDS/energyBand/energyToScore/hourDate/windowAtHour from ./timeline,
 *          AcademicTask/CalendarEvent/EnergyCheckIn from @/data/types
 * [OUTPUT]: provides SelectedHourCard and SelectedHourCardProps
 * [POS]: selected-hour inspector sidebar card of web/src/features/schedule, ported 1:1 from schedule-DOKhKzRk.js (We);
 *        shows recorded check-ins for past hours, commitments for busy hours, or top ranked tasks for open hours.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { ArrowRight, BatteryCharging, History, Lock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AcademicTask, CalendarEvent, EnergyCheckIn } from "@/data/types";
import {
  checkInEnergy5,
  ENERGY_LABELS,
  nearestPrediction,
  type PredictionRow,
} from "@/features/pulse/model";
import { type FreeWindow, rankTasks } from "@/features/pulse/recommendation";
import { formatHour, formatLongDate, formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  checkInsAtHour,
  ENERGY_BANDS,
  energyBand,
  energyToScore,
  hourDate,
  windowAtHour,
} from "./timeline";

const DEMAND_LABELS: Record<string, string> = {
  low: "Light focus",
  medium: "Steady focus",
  high: "Deep focus",
};

export interface SelectedHourCardProps {
  day?: Date;
  hour: number;
  rows?: PredictionRow[];
  checkIns?: EnergyCheckIn[];
  tasks?: AcademicTask[];
  windows?: FreeWindow[];
  events?: CalendarEvent[];
  now?: Date;
  onStart?: (task: AcademicTask) => void;
  onClear?: () => void;
}

export function SelectedHourCard({
  day = new Date(),
  hour,
  rows = [],
  checkIns = [],
  tasks = [],
  windows = [],
  events = [],
  now = new Date(),
  onStart,
  onClear,
}: SelectedHourCardProps) {
  const predicted = nearestPrediction(rows, hour);
  const score = energyToScore(predicted);
  const bandMeta = ENERGY_BANDS[energyBand(predicted)];
  const slotDate = hourDate(day, hour);
  const isPast = slotDate.getTime() < now.getTime();
  const hourCheckIns = checkInsAtHour(checkIns, day, hour);
  const commitment = events.find(
    (ev) => new Date(ev.start_time) <= slotDate && new Date(ev.end_time) > slotDate,
  );
  const openWindow = windowAtHour(windows, day, hour);
  const suggestedTasks =
    !isPast && !commitment && openWindow
      ? rankTasks(tasks, { energy: predicted ?? 5, windows: [openWindow], predictions: rows, now: slotDate }).slice(0, 3)
      : [];

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {isPast ? "Recorded" : "Selected time"}
          </p>
          <h2 className="mt-1 font-display text-base font-semibold text-primary">
            {formatLongDate(day)} · {formatHour(hour)}
          </h2>
        </div>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear selected time"
            className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-surface hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center gap-3">
        <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-xl", bandMeta.cell)}>
          <BatteryCharging className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold leading-none text-primary">
            {score ?? "–"}
            <span className="ml-1 text-sm font-medium text-muted-foreground">/ 100</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Predicted {bandMeta.label.toLowerCase()} energy
            {isPast ? " for this hour" : " — an estimate, not a measurement"}
          </p>
        </div>
      </div>

      {isPast && (
        <div className="mt-4 rounded-xl bg-surface/60 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            <History className="h-3.5 w-3.5" /> What you actually reported
          </p>
          {hourCheckIns.length ? (
            <ul className="mt-2 space-y-1.5">
              {hourCheckIns.map((entry) => {
                const energy5 = checkInEnergy5(entry);
                return (
                  <li key={entry.id} className="text-sm text-primary">
                    <span className="font-semibold">
                      {energy5}/5 — {(energy5 != null && ENERGY_LABELS[energy5]) || "Logged"}
                    </span>
                    <span className="text-muted-foreground">
                      {" "}
                      at{" "}
                      {new Date(entry.recorded_at).toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                      {entry.focus_rating ? ` · focus ${entry.focus_rating}/5` : ""}
                    </span>
                    {entry.reason && (
                      <span className="mt-0.5 block text-xs italic text-muted-foreground">“{entry.reason}”</span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-1.5 text-sm text-muted-foreground">
              No check-in recorded at this time, so only the estimate is available.
            </p>
          )}
        </div>
      )}

      {!isPast && commitment && (
        <div className="mt-4 rounded-xl bg-surface/60 p-3">
          <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
            <Lock className="h-3.5 w-3.5 text-muted-foreground" /> You&apos;re committed then
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {commitment.title} ·{" "}
            {formatMinutes((new Date(commitment.end_time).getTime() - new Date(commitment.start_time).getTime()) / 6e4)}
          </p>
        </div>
      )}

      {!isPast && !commitment && (
        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Suits this energy
          </p>
          {!openWindow && (
            <p className="mt-1.5 text-sm text-muted-foreground">
              This hour is outside your study hours — nothing is scheduled here.
            </p>
          )}
          {openWindow && suggestedTasks.length === 0 && (
            <p className="mt-1.5 text-sm text-muted-foreground">
              No open task fits {formatMinutes(openWindow.minutes)} at this energy yet. Add a shorter task or pick
              another hour.
            </p>
          )}
          {suggestedTasks.length > 0 && (
            <ul className="mt-2 space-y-1">
              {suggestedTasks.map((ranked) => (
                <li key={ranked.task.id} className="rounded-xl px-1 py-2 hover:bg-surface/60">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-primary">{ranked.task.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatMinutes(ranked.sessionMinutes)} · {DEMAND_LABELS[ranked.task.cognitive_demand]} · match{" "}
                        {ranked.score}
                      </p>
                    </div>
                    {onStart && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onStart(ranked.task)}
                        className="shrink-0 rounded-lg text-accent-foreground hover:bg-lavender-tint"
                      >
                        Start <ArrowRight className="ml-1 h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-muted-foreground">
            Ranked from your own tasks by energy fit, the free window, deadline and priority.
          </p>
        </div>
      )}
    </section>
  );
}
