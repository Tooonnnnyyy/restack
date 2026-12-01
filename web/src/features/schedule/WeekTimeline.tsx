/**
 * [INPUT]: depends on cn from @/lib/utils, formatHour/formatTime from @/lib/format, eventTypeMeta from ./timeline,
 *          EnergyRail from ./EnergyRail, CalendarEvent/EnergyCheckIn from @/data/types, PredictionRow from @/features/pulse/model
 * [OUTPUT]: provides WeekTimeline and WeekTimelineProps
 * [POS]: 5-day weekday timeline grid of web/src/features/schedule, ported 1:1 from schedule-DOKhKzRk.js (Be);
 *        rendered by SchedulePage when week view is active.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { CalendarEvent, EnergyCheckIn } from "@/data/types";
import type { PredictionRow } from "@/features/pulse/model";
import { formatHour, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EnergyRail } from "./EnergyRail";
import { eventTypeMeta } from "./timeline";

const START_HOUR = 7;
const HOUR_HEIGHT = 52;
const DAY_MS = 864e5;
const GRID_HEIGHT = 14 * HOUR_HEIGHT;

const mondayOf = (value: Date) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
};

interface PlacedEvent {
  event: CalendarEvent;
  lane: number;
}

const layoutDayEvents = (dayEvents: CalendarEvent[]): { placed: PlacedEvent[]; lanes: number } => {
  const laneEnds: number[] = [];
  const placed = dayEvents.map((event) => {
    const startMs = new Date(event.start_time).getTime();
    const endMs = new Date(event.end_time).getTime();
    let lane = laneEnds.findIndex((end) => end <= startMs);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(endMs);
    } else {
      laneEnds[lane] = endMs;
    }
    return { event, lane };
  });
  return { placed, lanes: Math.max(1, laneEnds.length) };
};

export interface WeekTimelineProps {
  weekStart: Date;
  events?: CalendarEvent[];
  now?: Date;
  onSelectDay?: (day: Date) => void;
  energyRows?: PredictionRow[];
  checkIns?: EnergyCheckIn[];
  energyDay?: Date;
}

export function WeekTimeline({
  weekStart,
  events = [],
  now = new Date(),
  onSelectDay,
  energyRows = [],
  checkIns = [],
  energyDay,
}: WeekTimelineProps) {
  const monday = mondayOf(weekStart);
  const days = Array.from({ length: 5 }, (_, index) => new Date(monday.getTime() + index * DAY_MS));
  const hours = Array.from({ length: 14 }, (_, index) => START_HOUR + index);
  const nowTop = (now.getHours() + now.getMinutes() / 60 - START_HOUR) * HOUR_HEIGHT;

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px]">
        <div className="flex border-b border-border pb-2">
          <div className="w-11 shrink-0" />
          <div className="w-[70px] shrink-0" />
          {days.map((day) => {
            const isToday = day.toDateString() === now.toDateString();
            return (
              <button
                key={day.toISOString()}
                type="button"
                onClick={() => onSelectDay?.(day)}
                className="flex-1 rounded-lg px-1 py-1 text-center transition-colors hover:bg-surface/70"
              >
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {day.toLocaleDateString("en-US", { weekday: "short" })}
                </span>
                <span
                  className={cn(
                    "mx-auto mt-1 grid h-7 w-7 place-items-center rounded-full font-display text-sm font-bold",
                    isToday ? "bg-primary text-primary-foreground" : "text-primary",
                  )}
                >
                  {day.getDate()}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex">
          <div className="w-11 shrink-0" style={{ height: GRID_HEIGHT }}>
            {hours.map((hour) => (
              <div
                key={hour}
                className="relative -top-1.5 pr-1 text-right text-[10px] font-medium text-muted-foreground"
                style={{ height: HOUR_HEIGHT }}
              >
                {formatHour(hour)}
              </div>
            ))}
          </div>
          <div className="w-[70px] shrink-0 pr-1" style={{ height: GRID_HEIGHT }}>
            <EnergyRail
              rows={energyRows}
              checkIns={checkIns}
              day={energyDay || now}
              now={now}
              hourHeight={HOUR_HEIGHT}
              onSelect={() => onSelectDay?.(energyDay || now)}
              compact
            />
          </div>
          {days.map((day) => {
            const { placed, lanes } = layoutDayEvents(
              events
                .filter((ev) => new Date(ev.start_time).toDateString() === day.toDateString())
                .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()),
            );
            const isToday = day.toDateString() === now.toDateString();

            return (
              <div
                key={day.toISOString()}
                className="relative flex-1 border-l border-border/70"
                style={{ height: GRID_HEIGHT }}
              >
                {hours.map((hour) => (
                  <div
                    key={hour}
                    className="absolute inset-x-0 border-t border-border/40"
                    style={{ top: (hour - START_HOUR) * HOUR_HEIGHT }}
                  />
                ))}
                {isToday && nowTop > 0 && nowTop < GRID_HEIGHT && (
                  <div className="absolute inset-x-0 z-10 border-t-2 border-rose-400" style={{ top: nowTop }} />
                )}
                {placed.map(({ event, lane }) => {
                  const start = new Date(event.start_time);
                  const end = new Date(event.end_time);
                  const startMinutes = (start.getHours() + start.getMinutes() / 60 - START_HOUR) * 60;
                  const endMinutes = (end.getHours() + end.getMinutes() / 60 - START_HOUR) * 60;
                  const top = (startMinutes / 60) * HOUR_HEIGHT;
                  const height = Math.max(26, ((endMinutes - startMinutes) / 60) * HOUR_HEIGHT - 2);
                  const meta = eventTypeMeta(event.event_type);

                  return (
                    <div
                      key={event.id}
                      className={cn(
                        "absolute overflow-hidden rounded-lg border-l-[3px] px-1.5 py-1 shadow-sm",
                        meta.block,
                      )}
                      style={{
                        top,
                        height,
                        left: `calc(${(lane * 100) / lanes}% + 2px)`,
                        width: `calc(${100 / lanes}% - 4px)`,
                      }}
                    >
                      <p className="truncate text-[11px] font-semibold leading-tight text-primary">{event.title}</p>
                      {height > 38 && (
                        <p className="truncate text-[10px] text-muted-foreground">{formatTime(event.start_time)}</p>
                      )}
                      {height > 62 && event.location && (
                        <p className="truncate text-[10px] text-muted-foreground">{event.location}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
