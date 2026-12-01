/**
 * [INPUT]: depends on formatMinutes from @/lib/format, cn from @/lib/utils, and DayLoad from @/features/pulse/workload
 * [OUTPUT]: provides DailyLoadChart
 * [POS]: 14-day vertical load bar chart of web/src/features/workload, ported from workload-DAG3hVBe.js; rendered by WorkloadPage
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DayLoad } from "@/features/pulse/workload";

export interface DailyLoadChartProps {
  rows?: DayLoad[];
}

export function DailyLoadChart({ rows = [] }: DailyLoadChartProps) {
  const maxMinutes = Math.max(60, ...rows.map((row) => row.minutes));
  return (
    <div className="flex items-end gap-1.5 overflow-x-auto pb-1">
      {rows.map((row) => {
        const heavy = row.minutes >= 180;
        const active = row.minutes > 0 && !heavy;
        return (
          <div
            key={row.day.toISOString()}
            title={`${row.day.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })} · ${row.minutes ? formatMinutes(row.minutes) : "nothing due"}`}
            className="flex min-w-[34px] flex-1 flex-col items-center gap-1.5 rounded-lg px-1 py-1"
          >
            <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">
              {row.minutes ? Math.round(row.minutes) : ""}
            </span>
            <span className="flex h-24 w-full items-end">
              <span
                className={cn(
                  "w-full rounded-t-md transition-all duration-500",
                  heavy ? "bg-rose-400" : active ? "bg-lavender" : "bg-surface",
                )}
                style={{ height: `${Math.max(row.minutes ? 8 : 2, (row.minutes / maxMinutes) * 100)}%` }}
              />
            </span>
            <span className="text-[10px] font-medium uppercase text-muted-foreground">
              {row.day.toLocaleDateString("en-US", { weekday: "narrow" })}
            </span>
            <span className="text-[10px] tabular-nums text-muted-foreground">{row.day.getDate()}</span>
          </div>
        );
      })}
    </div>
  );
}
