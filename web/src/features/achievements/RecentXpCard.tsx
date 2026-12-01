/**
 * [INPUT]: depends on RecentXpEvent from @/features/gamification/derive
 * [OUTPUT]: provides RecentXpCard
 * [POS]: recent XP activity list of web/src/features/achievements, ported 1:1 from achievements-C38N6Y5M.js
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { RecentXpEvent } from "@/features/gamification/derive";

export interface RecentXpCardProps {
  recent: RecentXpEvent[];
}

export function RecentXpCard({ recent }: RecentXpCardProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-base font-semibold text-primary">Recent XP</h2>
      {recent.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Finish a task or log a check-in and it will show up here.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {recent.map((event, idx) => (
            <li key={`${event.created_date}-${idx}`} className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate text-muted-foreground">{event.label}</span>
              <span className="shrink-0 font-semibold text-teal">+{event.xp} XP</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-muted-foreground">
        XP is awarded once per completed item. Repeating a check-in in the same part of the day does not earn it again.
      </p>
    </section>
  );
}
