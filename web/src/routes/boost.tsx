/**
 * [INPUT]: depends on entities from @/data/entities, PageHeader, boost feature components/activities, recommendation/pulse/format helpers, sonner
 * [OUTPUT]: provides BoostPage (route "/boost")
 * [POS]: Boost My Energy route of web/src/routes, ported from boost-DRdCKXLA.js; suggests gap-fitting resets, tracks ActivitySession before/after ratings, manages custom EnergyActivity rows
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Info, Plus, Sparkles, Timer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { entities } from "@/data/entities";
import type { ActivitySession, CalendarEvent, EnergyActivity, EnergyCheckIn } from "@/data/types";
import { ActivityCard } from "@/features/boost/ActivityCard";
import {
  BOOST_ACTIVITIES,
  FATIGUE_STYLES,
  historyByKey,
  inferFatigueStyles,
  suggestBoostActivities,
  summarizeActivityHistory,
  type BoostActivity,
  type BoostCategory,
  type FatigueStyle,
} from "@/features/boost/activities";
import { CustomActivityDialog, type CustomActivityDraft } from "@/features/boost/CustomActivityDialog";
import { PatternsTable } from "@/features/boost/PatternsTable";
import { SessionRatingDialog, type SessionRatingSubmission } from "@/features/boost/SessionRatingDialog";
import { asArray, checkInEnergy5, clamp } from "@/features/pulse/model";
import { freeWindowsFromNow } from "@/features/pulse/recommendation";
import { formatMinutes, formatShortDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------- constants --- */
const CATEGORY_STYLES: Record<BoostCategory, FatigueStyle[]> = {
  movement: ["physical", "motivation"],
  rest: ["sleepy", "mental"],
  food: ["physical"],
  daylight: ["sleepy", "mental"],
  sensory: ["mental", "motivation"],
  social: ["mental"],
  custom: ["mental"],
};

const resolveCustomCategory = (value: string | null | undefined): BoostCategory =>
  value && value in CATEGORY_STYLES ? (value as BoostCategory) : "custom";

const caffeineCaution = (name: string) =>
  /coffee|caffeine|energy drink|espresso|latte|matcha/i.test(name)
    ? "Caffeine can affect sleep for hours. Your call — PULSE will not suggest it for you."
    : "";

type RatingDialogState =
  | {
      mode: "before";
      activity: { key: string; name: string; category: BoostCategory; minutes: number };
    }
  | {
      mode: "after";
      activity: { name: string; minutes: number };
    };

/* ------------------------------------------------------------------ page --- */
export function BoostPage() {
  const [sessions, setSessions] = useState<ActivitySession[]>([]);
  const [customRows, setCustomRows] = useState<EnergyActivity[]>([]);
  const [latestCheckIn, setLatestCheckIn] = useState<EnergyCheckIn | null>(null);
  const [todayEvents, setTodayEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStyles, setSelectedStyles] = useState<FatigueStyle[] | null>(null);
  const [dialogState, setDialogState] = useState<RatingDialogState | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => new Date());

  const load = useCallback(async () => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const nextDay = new Date(startOfDay.getTime() + 864e5);
    const [sessionList, customList, checkInList, eventList] = await Promise.all([
      entities.ActivitySession.list("-started_at", 100),
      entities.EnergyActivity.list("-created_date", 100),
      entities.EnergyCheckIn.list("-recorded_at", 1),
      entities.CalendarEvent.filter(
        { start_time: { $gte: startOfDay.toISOString(), $lt: nextDay.toISOString() } },
        { sort: "start_time", limit: 20 },
      ),
    ]);
    setSessions(asArray(sessionList));
    setCustomRows(asArray(customList));
    setLatestCheckIn(asArray(checkInList)[0] ?? null);
    setTodayEvents(asArray(eventList));
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const freeWindows = useMemo(() => freeWindowsFromNow(todayEvents, { now, minMinutes: 5 }), [todayEvents, now]);
  const availableMinutes = freeWindows[0]?.minutes ?? 0;
  const currentEnergy = checkInEnergy5(latestCheckIn) ?? 3;
  const currentFocus =
    typeof latestCheckIn?.focus_rating === "number"
      ? clamp(Math.round(latestCheckIn.focus_rating), 1, 5)
      : currentEnergy;

  const historySummary = useMemo(() => summarizeActivityHistory(sessions), [sessions]);
  const historyMap = useMemo(() => historyByKey(historySummary), [historySummary]);
  const activeStyles = selectedStyles ?? inferFatigueStyles({ energy: currentEnergy, focus: currentFocus });

  const customActivities = useMemo<BoostActivity[]>(
    () =>
      customRows.map((row) => {
        const category = resolveCustomCategory(row.activity_id);
        return {
          key: row.id,
          name: row.activity_name,
          category,
          minutes: row.minutes || 10,
          detail: row.description || "Your own activity.",
          styles: CATEGORY_STYLES[category] ?? ["mental"],
          caution: caffeineCaution(row.activity_name),
          isCustom: true,
        };
      }),
    [customRows],
  );

  const suggestions = useMemo(
    () =>
      suggestBoostActivities({
        energy: currentEnergy,
        focus: currentFocus,
        availableMinutes: Math.max(availableMinutes, 5),
        styles: activeStyles,
        history: historyMap,
        extra: customActivities,
        limit: 3,
      }),
    [currentEnergy, currentFocus, availableMinutes, activeStyles, historyMap, customActivities],
  );

  const activeSession = sessions.find((session) => session.status === "active") ?? null;
  const recentSessions = sessions.filter((session) => session.status === "completed").slice(0, 6);

  const toggleStyle = (style: FatigueStyle) => {
    const base = selectedStyles ?? inferFatigueStyles({ energy: currentEnergy, focus: currentFocus });
    const next = base.includes(style) ? base.filter((item) => item !== style) : [...base, style];
    setSelectedStyles(next.length ? next : base);
  };

  const handleStartSession = async ({ energy, focus }: SessionRatingSubmission) => {
    if (!dialogState || dialogState.mode !== "before") return;
    setBusy(true);
    try {
      const { activity } = dialogState;
      await entities.ActivitySession.create({
        activity_id: activity.key,
        activity_name: activity.name,
        category: activity.category,
        duration_minutes: activity.minutes,
        energy_before: energy,
        focus_before: focus,
        started_at: new Date().toISOString(),
        status: "active",
      });
      setDialogState(null);
      await load();
      toast.success(`${activity.name} started — rate it when you're done`);
    } finally {
      setBusy(false);
    }
  };

  const handleFinishSession = async ({ energy, focus }: SessionRatingSubmission) => {
    if (!activeSession) return;
    setBusy(true);
    try {
      const minutesElapsed = Math.max(1, Math.round((Date.now() - new Date(activeSession.started_at).getTime()) / 6e4));
      await entities.ActivitySession.update(activeSession.id, {
        status: "completed",
        completed_at: new Date().toISOString(),
        energy_after: energy,
        focus_after: focus,
        minutes_elapsed: minutesElapsed,
      });
      setDialogState(null);
      await load();
      toast.success(`Logged: energy ${activeSession.energy_before}/5 → ${energy}/5 — your own report`);
    } finally {
      setBusy(false);
    }
  };

  const handleAddCustom = async (draft: CustomActivityDraft) => {
    setBusy(true);
    try {
      await entities.EnergyActivity.create({
        activity_name: draft.name,
        activity_id: draft.category,
        minutes: draft.duration_minutes,
        description: draft.notes,
        is_custom: true,
      });
      setAddOpen(false);
      await load();
      toast.success("Activity added");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCustom = async (row: EnergyActivity) => {
    await entities.EnergyActivity.delete(row.id);
    await load();
    toast.success("Custom activity removed");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Boost my energy"
        subtitle="Practical resets that fit the gap you actually have. Everything here is self-reported — not medical advice."
        action={
          <Button variant="outline" onClick={() => setAddOpen(true)} className="rounded-xl">
            <Plus className="mr-1.5 h-4 w-4" /> Add custom activity
          </Button>
        }
      />

      {activeSession && (
        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-teal/30 bg-teal-tint/50 px-4 py-3">
          <Timer className="h-4 w-4 text-teal" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-primary">{activeSession.activity_name} — in progress</p>
            <p className="text-[11px] text-muted-foreground">
              Started {formatTime(activeSession.started_at)} · energy before {activeSession.energy_before}/5
            </p>
          </div>
          <Button
            size="sm"
            onClick={() =>
              setDialogState({
                mode: "after",
                activity: {
                  name: activeSession.activity_name || "Activity",
                  minutes: activeSession.duration_minutes ?? 10,
                },
              })
            }
            className="rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
          >
            Finish &amp; rate
          </Button>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-primary">Right now</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {latestCheckIn
                    ? `You reported energy ${currentEnergy}/5 and focus ${currentFocus}/5 at ${formatTime(latestCheckIn.recorded_at)}.`
                    : "No check-in today yet — PULSE is assuming a steady 3/5."}
                </p>
              </div>
              <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                {availableMinutes > 0 ? `${formatMinutes(availableMinutes)} free` : "No open window"}
              </span>
            </div>

            <div className="mt-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                What kind of tired?
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(Object.entries(FATIGUE_STYLES) as [FatigueStyle, string][]).map(([styleKey, styleLabel]) => {
                  const active = activeStyles.includes(styleKey);
                  return (
                    <button
                      key={styleKey}
                      type="button"
                      onClick={() => toggleStyle(styleKey)}
                      aria-pressed={active}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "bg-surface text-muted-foreground hover:text-primary",
                      )}
                    >
                      {styleLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {availableMinutes > 0 && freeWindows[0]?.until && (
              <p className="mt-3 text-[11px] text-muted-foreground">
                Next commitment: {freeWindows[0].until} at {formatTime(freeWindows[0].end)} — nothing here runs past it.
              </p>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {suggestions.map((activity) => (
                <ActivityCard
                  key={activity.key}
                  activity={activity}
                  reason={activity.reason}
                  busy={busy}
                  onStart={() => setDialogState({ mode: "before", activity })}
                />
              ))}
            </div>

            {!suggestions.length && (
              <p className="mt-4 rounded-xl bg-surface/70 px-3 py-3 text-sm text-muted-foreground">
                Nothing in the library fits this gap. A two-minute pause still counts — or add your own activity.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-primary">Activity library</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Everything you can start right now
                  {availableMinutes > 0 ? ` — filtered to ${formatMinutes(availableMinutes)} or less.` : "."}
                </p>
              </div>
              <Sparkles className="h-4 w-4 text-lavender" />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {BOOST_ACTIVITIES.filter((activity) =>
                availableMinutes > 0 ? activity.minutes <= availableMinutes : true,
              ).map((activity) => (
                <ActivityCard
                  key={activity.key}
                  activity={activity}
                  busy={busy}
                  onStart={() => setDialogState({ mode: "before", activity })}
                />
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-primary">Your own activities</h2>
              <Button variant="ghost" size="sm" onClick={() => setAddOpen(true)} className="h-8 rounded-lg text-xs">
                <Plus className="mr-1 h-3.5 w-3.5" /> Add
              </Button>
            </div>
            {customRows.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Coffee, a cold shower, a specific playlist — add whatever actually works for you.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border/70">
                {customRows.map((row) => {
                  const caution = caffeineCaution(row.activity_name);
                  return (
                    <li key={row.id} className="flex items-center gap-2 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-primary">{row.activity_name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {row.minutes || 10} min{row.description ? ` · ${row.description}` : ""}
                        </p>
                        {caution && <p className="mt-0.5 text-[11px] text-amber-700">{caution}</p>}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-lg text-xs"
                        onClick={() =>
                          setDialogState({
                            mode: "before",
                            activity: {
                              key: row.id,
                              name: row.activity_name,
                              category: resolveCustomCategory(row.activity_id),
                              minutes: row.minutes || 10,
                            },
                          })
                        }
                      >
                        Start
                      </Button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCustom(row)}
                        aria-label={`Delete ${row.activity_name}`}
                        className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-surface hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-5">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <h2 className="font-display text-base font-semibold text-primary">Your patterns</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Averages from your own before-and-after ratings, 1–5.
            </p>
            <div className="mt-3">
              <PatternsTable rows={historySummary} />
            </div>
            <p className="mt-3 border-t border-border pt-3 text-[11px] leading-snug text-muted-foreground">
              These are your observations, not evidence that an activity works. Two people can respond very differently.
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <h2 className="font-display text-base font-semibold text-primary">Recent sessions</h2>
            {loading && <p className="mt-2 text-sm text-muted-foreground">Loading…</p>}
            {!loading && recentSessions.length === 0 && (
              <p className="mt-2 text-sm text-muted-foreground">Nothing logged yet.</p>
            )}
            <ul className="mt-3 space-y-2">
              {recentSessions.map((session) => (
                <li key={session.id} className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-primary">{session.activity_name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatShortDate(session.started_at)} · {session.minutes_elapsed ?? 0} min
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-muted-foreground">
                    {session.energy_before}/5 → {session.energy_after}/5
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-border bg-surface/60 p-5">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                PULSE does not measure energy and cannot tell you why you feel a certain way. Nothing here is medical
                advice, and no activity is claimed to raise energy. If low energy is persistent, that is worth talking
                to a health professional about.
              </p>
            </div>
          </section>
        </div>
      </div>

      <SessionRatingDialog
        open={!!dialogState}
        mode={dialogState?.mode ?? "before"}
        activity={dialogState?.activity ?? null}
        initial={{ energy: currentEnergy, focus: currentFocus }}
        busy={busy}
        onOpenChange={(open) => {
          if (!open) setDialogState(null);
        }}
        onSubmit={dialogState?.mode === "after" ? handleFinishSession : handleStartSession}
      />

      <CustomActivityDialog open={addOpen} onOpenChange={setAddOpen} onSubmit={handleAddCustom} busy={busy} />
    </div>
  );
}
