/**
 * [INPUT]: depends on ChevronLeft and ChevronRight from lucide-react, cn from @/lib/utils, todayKey from @/features/gamification/xp,
 *          and ActivityDay from @/features/gamification/derive
 * [OUTPUT]: provides ActivityCalendar
 * [POS]: monthly academic activity calendar of web/src/features/achievements, ported 1:1 from achievements-C38N6Y5M.js
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { todayKey } from "@/features/gamification/xp";
import type { ActivityDay } from "@/features/gamification/derive";

const WEEKDAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"] as const;

interface CalendarCell {
  key: string;
  date: number;
  worked: boolean;
  count: number;
  rest: boolean;
  future: boolean;
}

export interface ActivityCalendarProps {
  days?: ActivityDay[];
}

export function ActivityCalendar({ days = [] }: ActivityCalendarProps) {
  const [monthOffset, setMonthOffset] = useState(0);
  const today = todayKey();

  const { label, cells } = useMemo(() => {
    const base = new Date();
    base.setDate(1);
    base.setMonth(base.getMonth() + monthOffset);
    const year = base.getFullYear();
    const month = base.getMonth();
    const leadingPads = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const byDay = new Map(days.map((d) => [d.day, d]));

    const grid: (CalendarCell | null)[] = Array.from({ length: leadingPads }, () => null);
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum += 1) {
      const key = todayKey(new Date(year, month, dayNum));
      const record = byDay.get(key);
      grid.push({
        key,
        date: dayNum,
        worked: (record?.tasks_completed ?? 0) > 0,
        count: record?.tasks_completed ?? 0,
        rest: !!record?.rest_day,
        future: key > today,
      });
    }

    return {
      label: base.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      cells: grid,
    };
  }, [days, monthOffset, today]);

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-primary">Academic activity</h2>
          <p className="text-xs text-muted-foreground">
            A day counts when you finish at least one planned piece of work.
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMonthOffset((offset) => offset - 1)}
            aria-label="Previous month"
            className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-surface hover:text-primary"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[104px] text-center text-xs font-semibold text-primary">{label}</span>
          <button
            type="button"
            onClick={() => setMonthOffset((offset) => Math.min(0, offset + 1))}
            disabled={!(monthOffset < 0)}
            aria-label="Next month"
            className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-surface hover:text-primary disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1.5">
        {WEEKDAY_LABELS.map((dayLabel, idx) => (
          <span
            key={`${dayLabel}-${idx}`}
            className="pb-1 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {dayLabel}
          </span>
        ))}
        {cells.map((cell, idx) =>
          cell ? (
            <div
              key={cell.key}
              title={`${cell.key}${cell.worked ? ` · ${cell.count} completed` : cell.rest ? " · planned rest" : ""}`}
              className={cn(
                "grid aspect-square place-items-center rounded-md border text-[10px] font-semibold transition-colors",
                cell.worked && "border-teal bg-teal text-white",
                !cell.worked && cell.rest && "border-lavender/50 bg-lavender-tint text-accent-foreground",
                !cell.worked &&
                  !cell.rest &&
                  cell.future &&
                  "border-dashed border-border/70 bg-transparent text-muted-foreground/50",
                !cell.worked && !cell.rest && !cell.future && "border-border bg-surface text-muted-foreground",
                cell.key === today && "ring-2 ring-primary/25",
              )}
            >
              {cell.date}
            </div>
          ) : (
            <div key={`pad-${idx}`} />
          ),
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-teal bg-teal" /> Worked
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-lavender/50 bg-lavender-tint" /> Planned rest
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-border bg-surface" /> Missed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-dashed border-border/70" /> Ahead
        </span>
      </div>
    </section>
  );
}
