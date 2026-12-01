/**
 * [INPUT]: depends on CalendarClock from lucide-react, cn from @/lib/utils, formatTime from @/lib/format,
 *          eventTypeMeta from ./timeline, CalendarEvent from @/data/types
 * [OUTPUT]: provides UpcomingEventsCard and UpcomingEventsCardProps
 * [POS]: upcoming commitments list card of web/src/features/schedule, ported 1:1 from schedule-DOKhKzRk.js (Ge);
 *        rendered below the timeline on SchedulePage and jumps to a commitment's day when clicked.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { CalendarClock } from "lucide-react";
import type { CalendarEvent } from "@/data/types";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { eventTypeMeta } from "./timeline";

export interface UpcomingEventsCardProps {
  events?: CalendarEvent[];
  now?: Date;
  onSelect?: (date: Date) => void;
  limit?: number;
}

export function UpcomingEventsCard({
  events = [],
  now = new Date(),
  onSelect,
  limit = 6,
}: UpcomingEventsCardProps) {
  const upcoming = events
    .filter((event) => new Date(event.start_time) > now)
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
    .slice(0, limit);

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-base font-semibold text-primary">Upcoming</h2>
        <span className="text-xs text-muted-foreground">Next commitments in the demo calendar</span>
      </div>
      {upcoming.length === 0 ? (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-surface/70 px-3 py-3 text-sm text-muted-foreground">
          <CalendarClock className="h-4 w-4 shrink-0" />
          Nothing upcoming — add a commitment or refresh the demo calendar.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {upcoming.map((event, index) => {
            const meta = eventTypeMeta(event.event_type);
            return (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => onSelect?.(new Date(event.start_time))}
                  className="flex w-full items-center gap-3 py-2.5 text-left transition-colors hover:text-primary"
                >
                  <span className={cn("h-2 w-2 shrink-0 rounded-full", meta.dot)} />
                  <span className="w-16 shrink-0 text-xs font-medium text-muted-foreground">
                    {new Date(event.start_time).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-primary">{event.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {formatTime(event.start_time)} – {formatTime(event.end_time)}
                      {event.location ? ` · ${event.location}` : ""}
                    </span>
                  </span>
                  {index === 0 && (
                    <span className="shrink-0 rounded-full bg-teal-tint px-2 py-0.5 text-[11px] font-semibold text-teal">
                      Next up
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
