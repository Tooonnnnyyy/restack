/**
 * [INPUT]: depends on Link from @tanstack/react-router, CalendarClock from lucide-react, cn from @/lib/utils,
 *          formatMinutes/formatTime from @/lib/format, eventTypeMeta from @/features/schedule/timeline,
 *          CalendarEvent from @/data/types
 * [OUTPUT]: provides NextCommitmentCard and NextCommitmentCardProps
 * [POS]: next scheduled event card of web/src/features/dashboard, ported 1:1 from _authed-CUAgltxX.js (function be);
 *        rendered in the right column of DashboardPage.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Link } from "@tanstack/react-router";
import { CalendarClock } from "lucide-react";
import type { CalendarEvent } from "@/data/types";
import { eventTypeMeta } from "@/features/schedule/timeline";
import { formatMinutes, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface NextCommitmentCardProps {
  events?: CalendarEvent[];
  now?: Date;
}

export function NextCommitmentCard({ events = [], now = new Date() }: NextCommitmentCardProps) {
  const nextEvent = events
    .filter((event) => new Date(event.start_time) > now)
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())[0];

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-base font-semibold text-primary">Next commitment</h2>
        <Link to="/schedule" className="text-xs font-semibold text-lavender hover:underline">
          Full schedule
        </Link>
      </div>
      {nextEvent ? (
        <div className="mt-3">
          <div className="flex items-start gap-2.5">
            <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", eventTypeMeta(nextEvent.event_type).dot)} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-primary">{nextEvent.title}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(nextEvent.start_time).toLocaleDateString("en-US", { weekday: "long" })} ·{" "}
                {formatTime(nextEvent.start_time)} – {formatTime(nextEvent.end_time)}
              </p>
              {nextEvent.location && <p className="mt-0.5 truncate text-xs text-muted-foreground">{nextEvent.location}</p>}
            </div>
          </div>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-lavender-tint px-2.5 py-1 text-[11px] font-semibold text-accent-foreground">
            <CalendarClock className="h-3.5 w-3.5" /> in{" "}
            {formatMinutes((new Date(nextEvent.start_time).getTime() - now.getTime()) / 6e4)}
          </span>
        </div>
      ) : (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarClock className="h-4 w-4 shrink-0" />
          Nothing else scheduled — the rest of your time is free.
        </p>
      )}
    </section>
  );
}
