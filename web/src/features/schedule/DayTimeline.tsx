/**
 * [INPUT]: depends on Trash2 from lucide-react, cn from @/lib/utils, formatHour/formatMinutes/formatTime from @/lib/format,
 *          isSameDay from @/features/pulse/model, FreeWindow from @/features/pulse/recommendation,
 *          eventTypeMeta from ./timeline, CalendarEvent from @/data/types
 * [OUTPUT]: provides DayTimeline and DayTimelineProps
 * [POS]: single-day hourly timeline of web/src/features/schedule, ported 1:1 from schedule-DOKhKzRk.js (He);
 *        displays open study windows, current-time indicator, and clickable/deletable event blocks.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Trash2 } from "lucide-react";
import type { CalendarEvent } from "@/data/types";
import { isSameDay } from "@/features/pulse/model";
import type { FreeWindow } from "@/features/pulse/recommendation";
import { formatHour, formatMinutes, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { eventTypeMeta } from "./timeline";

const toOffsetY = (value: string | number | Date, startHour: number, hourHeight: number) => {
  const date = new Date(value);
  return (date.getHours() + date.getMinutes() / 60 - startHour) * hourHeight;
};

export interface DayTimelineProps {
  day?: Date;
  events?: CalendarEvent[];
  windows?: FreeWindow[];
  now?: Date;
  onEdit?: (event: CalendarEvent) => void;
  onDelete?: (event: CalendarEvent) => void;
  startHour?: number;
  endHour?: number;
  hourHeight?: number;
}

export function DayTimeline({
  day = new Date(),
  events = [],
  windows = [],
  now = new Date(),
  onEdit,
  onDelete,
  startHour = 7,
  endHour = 21,
  hourHeight = 52,
}: DayTimelineProps) {
  const hours = Array.from({ length: endHour - startHour }, (_, index) => startHour + index);
  const totalHeight = hours.length * hourHeight;
  const isToday = isSameDay(day, now);
  const nowTop = (now.getHours() + now.getMinutes() / 60 - startHour) * hourHeight;

  return (
    <div className="flex min-w-[240px] flex-1">
      <div className="w-10 shrink-0" style={{ height: totalHeight }}>
        {hours.map((hour) => (
          <div
            key={hour}
            className="relative -top-1.5 pr-1 text-right text-[10px] font-medium text-muted-foreground"
            style={{ height: hourHeight }}
          >
            {formatHour(hour)}
          </div>
        ))}
      </div>
      <div className="relative flex-1 border-l border-border/70" style={{ height: totalHeight }}>
        {hours.map((hour) => (
          <div
            key={hour}
            className="absolute inset-x-0 border-t border-border/40"
            style={{ top: (hour - startHour) * hourHeight }}
          />
        ))}
        {windows.map((win, index) => {
          const top = toOffsetY(win.start, startHour, hourHeight);
          const height = Math.max(
            18,
            ((new Date(win.end).getTime() - new Date(win.start).getTime()) / 6e4 / 60) * hourHeight,
          );
          return (
            <div
              key={`free-${index}`}
              className="absolute inset-x-1 rounded-lg border border-dashed border-teal/40 bg-teal-tint/40 px-2 py-1"
              style={{ top: top + 1, height: height - 2 }}
            >
              <p className="truncate text-[10px] font-semibold text-teal">
                Free {formatMinutes(win.minutes)}
                {win.until ? ` · before ${win.until}` : ""}
              </p>
            </div>
          );
        })}
        {isToday && nowTop > 0 && nowTop < totalHeight && (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-rose-400"
            style={{ top: nowTop }}
          />
        )}
        {events.map((event) => {
          const top = toOffsetY(event.start_time, startHour, hourHeight);
          const height = Math.max(30, toOffsetY(event.end_time, startHour, hourHeight) - top - 2);
          const meta = eventTypeMeta(event.event_type);

          return (
            <div
              key={event.id}
              role="button"
              tabIndex={0}
              aria-label={`Edit ${event.title}`}
              onClick={() => onEdit?.(event)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onEdit?.(event);
                }
              }}
              className={cn(
                "group absolute inset-x-1 cursor-pointer overflow-hidden rounded-lg border-l-[3px] px-2 py-1 shadow-sm transition-shadow hover:shadow-md",
                meta.block,
              )}
              style={{ top, height }}
            >
              <div className="flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold leading-tight text-primary">{event.title}</p>
                  {height > 40 && (
                    <p className="truncate text-[10px] text-muted-foreground">
                      {formatTime(event.start_time)} – {formatTime(event.end_time)}
                    </p>
                  )}
                  {height > 62 && event.location && (
                    <p className="truncate text-[10px] text-muted-foreground">{event.location}</p>
                  )}
                </div>
                {onDelete && (
                  <button
                    type="button"
                    aria-label={`Delete ${event.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(event);
                    }}
                    className="grid h-5 w-5 shrink-0 place-items-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-card/70 hover:text-rose-600 focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
