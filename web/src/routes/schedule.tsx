/**
 * [INPUT]: depends on @tanstack/react-router, sonner, lucide-react, PageHeader, Button, AlertDialog,
 *          entities from @/data/entities, pulse model/store/recommendation, formatMinutes,
 *          and schedule feature components in @/features/schedule/*
 * [OUTPUT]: provides SchedulePage
 * [POS]: My Schedule page (/schedule) of web/src/routes, ported 1:1 from schedule-DOKhKzRk.js (Ke);
 *        coordinates day/week timelines, energy bands, selected-hour task suggestions, demo calendar sync, and event CRUD.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { entities } from "@/data/entities";
import type { AcademicTask, CalendarEvent, EnergyCheckIn, UserProfile } from "@/data/types";
import { asArray, isSameDate, type PredictionRow } from "@/features/pulse/model";
import { freeWindowsForDay } from "@/features/pulse/recommendation";
import {
  disconnectDemoCalendar,
  ensureDemoCalendar,
  ensureProfile,
  reconnectDemoCalendar,
  refreshPredictions,
} from "@/features/pulse/store";
import { DayTimeline } from "@/features/schedule/DayTimeline";
import { DemoCalendarBanner } from "@/features/schedule/DemoCalendarBanner";
import { EnergyLegend, EnergyRail } from "@/features/schedule/EnergyRail";
import { EventDialog, type EventSubmitPayload } from "@/features/schedule/EventDialog";
import { SelectedHourCard } from "@/features/schedule/SelectedHourCard";
import { OpenWindowsCard } from "@/features/schedule/timelineOpenWindows";
import { UpcomingEventsCard } from "@/features/schedule/UpcomingEventsCard";
import { WeekTimeline } from "@/features/schedule/WeekTimeline";
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";

const DAY_MS = 864e5;

const startOfDay = (value: string | number | Date) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

const startOfWeek = (value: string | number | Date) => {
  const date = startOfDay(value);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
};

type ScheduleView = "day" | "week";

export function SchedulePage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [tasks, setTasks] = useState<AcademicTask[]>([]);
  const [predictions, setPredictions] = useState<PredictionRow[]>([]);
  const [checkIns, setCheckIns] = useState<EnergyCheckIn[]>([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<ScheduleView>("day");
  const [selectedDay, setSelectedDay] = useState<Date>(() => startOfDay(new Date()));
  const [weekStartDate, setWeekStartDate] = useState<Date>(() => startOfWeek(new Date()));
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedHour, setSelectedHour] = useState<number>(() => new Date().getHours());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<CalendarEvent | null>(null);

  const loadSchedule = async () => {
    const nextProfile = await ensureProfile();
    const demoConnected = await ensureDemoCalendar(nextProfile);
    const rangeStart = startOfDay(new Date());
    rangeStart.setDate(rangeStart.getDate() - 7);
    const rangeEnd = new Date(rangeStart.getTime() + 42 * DAY_MS);
    const [rawEvents, rawCheckIns, rawTasks] = await Promise.all([
      entities.CalendarEvent.filter(
        { start_time: { $gte: rangeStart.toISOString(), $lt: rangeEnd.toISOString() } },
        { limit: 400, sort: "start_time" },
      ),
      entities.EnergyCheckIn.list("-recorded_at", 100),
      entities.AcademicTask.list("-created_date", 200),
    ]);
    const eventList = asArray(rawEvents);
    const checkInList = asArray(rawCheckIns);
    const predictionRows = await refreshPredictions(nextProfile, checkInList);
    setProfile(nextProfile);
    setConnected(demoConnected);
    setEvents(eventList);
    setCheckIns(checkInList);
    setPredictions(predictionRows);
    setTasks(asArray(rawTasks));
    setNow(new Date());
    setLoading(false);
  };

  useEffect(() => {
    void loadSchedule();
  }, []);

  const sevenDays = useMemo(() => {
    const today = startOfDay(new Date());
    return Array.from({ length: 7 }, (_, index) => new Date(today.getTime() + index * DAY_MS));
  }, []);

  const dayEvents = useMemo(
    () =>
      events
        .filter((ev) => isSameDate(ev.start_time, selectedDay))
        .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()),
    [events, selectedDay],
  );

  const dayWindows = useMemo(() => freeWindowsForDay(dayEvents, selectedDay), [dayEvents, selectedDay]);

  const committedMinutes = dayEvents.reduce(
    (sum, ev) => sum + (new Date(ev.end_time).getTime() - new Date(ev.start_time).getTime()) / 6e4,
    0,
  );

  const weekEvents = useMemo(
    () =>
      events.filter((ev) => {
        const dayMs = startOfDay(ev.start_time).getTime();
        return dayMs >= weekStartDate.getTime() && dayMs < weekStartDate.getTime() + 5 * DAY_MS;
      }),
    [events, weekStartDate],
  );

  const stepRange = (delta: number) => {
    if (view === "week") {
      setWeekStartDate(new Date(weekStartDate.getTime() + delta * 7 * DAY_MS));
      return;
    }
    const nextDay = new Date(selectedDay.getTime() + delta * DAY_MS);
    setSelectedDay(nextDay);
    setWeekStartDate(startOfWeek(nextDay));
  };

  const jumpToToday = () => {
    setSelectedDay(startOfDay(new Date()));
    setWeekStartDate(startOfWeek(new Date()));
    setSelectedHour(new Date().getHours());
  };

  const selectDay = (day: Date) => {
    setSelectedDay(startOfDay(day));
    setWeekStartDate(startOfWeek(day));
    setView("day");
  };

  const changeView = (nextView: ScheduleView) => {
    setView(nextView);
    if (nextView === "week") setWeekStartDate(startOfWeek(selectedDay));
  };

  const runDemoAction = async (action: () => Promise<void>, message: string) => {
    setBusy(true);
    try {
      await action();
      await loadSchedule();
      toast.success(message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEvent = async (payload: EventSubmitPayload) => {
    if (editingEvent) {
      await entities.CalendarEvent.update(editingEvent.id, payload);
      toast.success("Demo event updated");
    } else {
      await entities.CalendarEvent.create({ ...payload, source: "manual" });
      toast.success("Added to the demo calendar");
    }
    setEditingEvent(null);
    await loadSchedule();
  };

  const handleDeleteEvent = async () => {
    if (!deletingEvent) return;
    await entities.CalendarEvent.delete(deletingEvent.id);
    setDeletingEvent(null);
    await loadSchedule();
    toast.success("Removed from the demo calendar");
  };

  const handleStartTask = async (task: AcademicTask) => {
    if (task.status !== "in_progress") {
      await entities.AcademicTask.update(task.id, { status: "in_progress" });
    }
    toast.success(`“${task.title}” added to your focus list`);
    navigate({ to: "/tasks" });
  };

  const dayHeading = selectedDay.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const rangeLabel =
    view === "week"
      ? `${weekStartDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${new Date(
          weekStartDate.getTime() + 4 * DAY_MS,
        ).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
      : selectedDay.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Schedule"
        subtitle="A simulated Google Calendar. The gaps between these commitments are the time PULSE plans your study around."
        action={
          <Button
            onClick={() => {
              setEditingEvent(null);
              setDialogOpen(true);
            }}
            className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <CalendarPlus className="mr-1.5 h-4 w-4" /> Add event
          </Button>
        }
      />

      <DemoCalendarBanner
        connected={connected}
        busy={busy}
        onRefresh={() => void runDemoAction(() => reconnectDemoCalendar(profile), "Demo calendar reloaded")}
        onDisconnect={() => void runDemoAction(() => disconnectDemoCalendar(profile), "Demo calendar disconnected")}
        onConnect={() => void runDemoAction(() => reconnectDemoCalendar(profile), "Demo calendar connected")}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border bg-card p-1">
          {(
            [
              ["day", "Day"],
              ["week", "Week"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => changeView(key)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                view === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Previous" onClick={() => stepRange(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[130px] text-center text-sm font-semibold text-primary">{rangeLabel}</span>
          <Button variant="ghost" size="icon" aria-label="Next" onClick={() => stepRange(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={jumpToToday} className="rounded-xl">
            Today
          </Button>
        </div>
      </div>

      {view === "day" && (
        <div className="-mx-1 overflow-x-auto pb-1">
          <div className="flex gap-2 px-1">
            {sevenDays.map((day) => {
              const isSelected = isSameDate(day, selectedDay);
              const hasEvents = events.some((ev) => isSameDate(ev.start_time, day));
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={cn(
                    "flex min-w-[64px] flex-1 flex-col items-center rounded-2xl border px-3 py-2.5 transition-colors",
                    isSelected
                      ? "border-transparent bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-primary",
                  )}
                >
                  <span className="text-xs font-medium uppercase">
                    {day.toLocaleDateString("en-US", { weekday: "short" })}
                  </span>
                  <span className="mt-0.5 font-display text-lg font-bold leading-none">{day.getDate()}</span>
                  <span
                    className={cn(
                      "mt-1.5 h-1 w-1 rounded-full",
                      hasEvents ? (isSelected ? "bg-primary-foreground" : "bg-teal") : "bg-transparent",
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view === "day" ? (
        <div className="grid gap-5 lg:grid-cols-3">
          <section className="rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-5 lg:col-span-2">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-primary">{dayHeading}</h2>
              <span className="text-xs text-muted-foreground">{formatMinutes(committedMinutes)} committed</span>
            </div>
            {loading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Loading the demo calendar…</p>
            ) : (
              <>
                <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
                  <EnergyRail
                    rows={predictions}
                    checkIns={checkIns}
                    day={selectedDay}
                    now={now}
                    selectedHour={selectedHour}
                    onSelect={setSelectedHour}
                  />
                  <DayTimeline
                    day={selectedDay}
                    events={dayEvents}
                    windows={dayWindows}
                    now={now}
                    onEdit={(ev) => {
                      setEditingEvent(ev);
                      setDialogOpen(true);
                    }}
                    onDelete={setDeletingEvent}
                  />
                </div>
                <EnergyLegend className="mt-3" />
                <p className="mt-2 text-[11px] text-muted-foreground">
                  The rail is your estimated personal energy pattern, refined by your check-ins — not a physiological
                  measurement. Pick an hour to see what fits it.
                </p>
              </>
            )}
          </section>
          <div className="space-y-5">
            {!loading && (
              <SelectedHourCard
                day={selectedDay}
                hour={selectedHour}
                rows={predictions}
                checkIns={checkIns}
                tasks={tasks}
                windows={dayWindows}
                events={dayEvents}
                now={now}
                onStart={(task) => void handleStartTask(task)}
              />
            )}
            <OpenWindowsCard
              windows={dayWindows}
              title="Open windows"
              subtitle="Gaps between commitments on this day — where PULSE can put a task."
            />
          </div>
        </div>
      ) : (
        <section className="rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-5">
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading the demo calendar…</p>
          ) : weekEvents.length ? (
            <>
              <WeekTimeline
                weekStart={weekStartDate}
                events={weekEvents}
                now={now}
                onSelectDay={selectDay}
                energyRows={predictions}
                checkIns={checkIns}
                energyDay={selectedDay}
              />
              <EnergyLegend className="mt-3" />
              <p className="mt-2 text-[11px] text-muted-foreground">
                Energy is predicted per hour for {selectedDay.toLocaleDateString("en-US", { weekday: "long" })}. Open a
                day to select an hour.
              </p>
            </>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No commitments this week. Refresh the demo calendar or add an event.
            </p>
          )}
        </section>
      )}

      <UpcomingEventsCard events={events} now={now} onSelect={selectDay} />

      <EventDialog
        open={dialogOpen}
        onOpenChange={(nextOpen) => {
          setDialogOpen(nextOpen);
          if (!nextOpen) setEditingEvent(null);
        }}
        event={editingEvent}
        onSubmit={handleSaveEvent}
      />

      <AlertDialog open={!!deletingEvent} onOpenChange={(nextOpen) => !nextOpen && setDeletingEvent(null)}>
        <AlertDialogContent className="rounded-[20px]">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this event?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deletingEvent?.title}” will be removed from the demo calendar, and the time it took becomes free again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleDeleteEvent()} className="bg-rose-600 hover:bg-rose-700">
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
