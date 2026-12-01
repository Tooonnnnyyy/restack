/**
 * [INPUT]: depends on cn from @/lib/utils and ActivityHistorySummary from ./activities
 * [OUTPUT]: provides PatternsTable and PatternsTableProps
 * [POS]: personal before/after averages table of web/src/features/boost, ported from boost-DRdCKXLA.js; rendered in BoostPage sidebar
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { cn } from "@/lib/utils";
import type { ActivityHistorySummary } from "./activities";

const formatRating = (value: number) => value.toFixed(1);

export interface PatternsTableProps {
  rows: ActivityHistorySummary[];
}

export function PatternsTable({ rows }: PatternsTableProps) {
  if (!rows.length) {
    return (
      <p className="text-sm leading-relaxed text-muted-foreground">
        Nothing to compare yet. Log a session before and after, and your own averages will appear here — never anyone
        else&apos;s, and never invented numbers.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
            <th className="pb-2 text-left font-semibold">Activity</th>
            <th className="pb-2 text-right font-semibold">Before</th>
            <th className="pb-2 text-right font-semibold">After</th>
            <th className="pb-2 text-right font-semibold">Change</th>
            <th className="pb-2 text-right font-semibold">Times</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {rows.map((row) => (
            <tr key={row.key}>
              <td className="py-2 pr-2">
                <p className="font-medium text-primary">{row.name}</p>
                <p className="text-[10px] text-muted-foreground">~{row.minutes} min</p>
              </td>
              <td className="py-2 text-right tabular-nums text-muted-foreground">{formatRating(row.before)}</td>
              <td className="py-2 text-right tabular-nums text-muted-foreground">{formatRating(row.after)}</td>
              <td
                className={cn(
                  "py-2 text-right font-semibold tabular-nums",
                  row.delta > 0 ? "text-teal" : row.delta < 0 ? "text-rose-600" : "text-muted-foreground",
                )}
              >
                {row.delta > 0 ? "+" : ""}
                {formatRating(row.delta)}
              </td>
              <td className="py-2 text-right tabular-nums text-muted-foreground">{row.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
