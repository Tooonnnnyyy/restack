/**
 * [INPUT]: depends on entities, PageHeader, Button, AlertDialog, CheckInCard/EnergyCurveChart/logCheckIn, EstimateLearningCard/CheckInRemindersCard, pulse model/store, formatTime, sonner, Link
 * [OUTPUT]: provides EnergyPage (route "/energy")
 * [POS]: Energy overview route of web/src/routes, ported from energy-DY2Ste_U.js; plots predicted curve vs check-ins, logs new check-ins, manages reminders and check-in history
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BatteryCharging, SlidersHorizontal, Trash2 } from "lucide-react";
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
import type { CalendarEvent, DayWindow, EnergyCheckIn, UserProfile } from "@/data/types";
import { CheckInCard, EnergyCurveChart, logCheckIn, type BusyRange } from "@/features/checkin";
import { CheckInRemindersCard } from "@/features/energy/CheckInRemindersCard";
import { EstimateLearningCard } from "@/features/energy/EstimateLearningCard";
import { asArray, checkedWindowsToday, checkInEnergy5, isSameDate, type PredictionRow } from "@/features/pulse/model";
import { getProfile, refreshPredictions } from "@/features/pulse/store";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------- constants --- */
const ENERGY_BADGE_TONES: Record<number, string> = {
  1: "bg-surface text-muted-foreground",
  2: "bg-amber-50 text-amber-700",
  3: "bg-lavender-tint text-accent-foreground",
  4: "bg-teal-tint text-teal",
  5: "bg-teal text-white",
};

/* ------------------------------------------------------------------ page --- */
export function EnergyPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [predictions, setPredictions] = useState<PredictionRow[]>([]);
  const [checkIns, setCheckIns] = useState<EnergyCheckIn[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [energy, setEnergy] = useState(3);
  const [focus, setFocus] = useState(3);
  const [reason, setReason] = useState("");
  const [pendingDelete, setPendingDelete] = useState<EnergyCheckIn | null>(null);
  const [now] = useState(() => new Date());

  const load = useCallback(async () => {
    const currentProfile = await getProfile();
    const checkInRows = asArray(await entities.EnergyCheckIn.list("-recorded_at", 200));
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart.getTime() + 864e5);
    const [predictionRows, eventRows] = await Promise.all([
      refreshPredictions(currentProfile, checkInRows),
      entities.CalendarEvent.filter(
        { start_time: { $gte: dayStart.toISOString(), $lt: dayEnd.toISOString() } },
        { limit: 200 },
      ),
    ]);
    setProfile(currentProfile);
    setPredictions(predictionRows);
    setCheckIns(checkInRows);
    setEvents(asArray(eventRows).filter((event) => isSameDate(event.start_time, now)));
    setLoading(false);
  }, [now]);

  useEffect(() => {
    void load();
  }, [load]);

  const todayCheckIns = useMemo(
    () => checkIns.filter((checkIn) => isSameDate(checkIn.recorded_at, now)),
    [checkIns, now],
  );

  const busy = useMemo<BusyRange[]>(
    () =>
      events.map((event) => {
        const start = new Date(event.start_time);
        const end = new Date(event.end_time);
        return {
          startHour: start.getHours() + start.getMinutes() / 60,
          endHour: end.getHours() + end.getMinutes() / 60,
        };
      }),
    [events],
  );

  const handleLogCheckIn = async () => {
    setSaving(true);
    try {
      await logCheckIn({
        energy_rating: energy,
        focus_rating: focus,
        reason,
        recorded_at: new Date().toISOString(),
        source: "manual",
      });
      setReason("");
      await load();
      toast.success("Check-in saved");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleReminder = async (windowKey: DayWindow, enabled: boolean) => {
    if (!profile?.id) return;
    setSaving(true);
    try {
      const field = `reminder_${windowKey}` as const;
      const updated = await entities.UserProfile.update(profile.id, { [field]: enabled });
      setProfile({ ...profile, ...updated, [field]: enabled });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCheckIn = async () => {
    if (!pendingDelete) return;
    await entities.EnergyCheckIn.delete(pendingDelete.id);
    setPendingDelete(null);
    await load();
    toast.success("Check-in removed");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Energy"
        subtitle={`Estimated from your onboarding answers and refined by ${checkIns.length} check-in${checkIns.length === 1 ? "" : "s"}.`}
        action={
          <Button asChild variant="outline" className="rounded-xl">
            <Link to="/energy-profile">
              <SlidersHorizontal className="mr-1.5 h-4 w-4" /> Energy profile
            </Link>
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-5">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft lg:col-span-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-primary">Today&apos;s energy</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Estimated personal pattern — not a physiological measurement.
              </p>
            </div>
            <span className="text-xs text-muted-foreground">
              {todayCheckIns.length
                ? `${todayCheckIns.length} check-in${todayCheckIns.length === 1 ? "" : "s"} today`
                : "No check-ins yet today"}
            </span>
          </div>
          <div className="mt-3">
            {loading ? (
              <div className="grid h-[220px] place-items-center text-sm text-muted-foreground">Loading…</div>
            ) : (
              <EnergyCurveChart points={predictions} checkIns={checkIns} busy={busy} now={now} />
            )}
          </div>
        </section>

        <div className="lg:col-span-2">
          <CheckInCard
            energy={energy}
            focus={focus}
            reason={reason}
            onEnergy={setEnergy}
            onFocus={setFocus}
            onReason={setReason}
            onLog={handleLogCheckIn}
            logged={todayCheckIns.length > 0}
            saving={saving}
          />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <EstimateLearningCard profile={profile} checkIns={checkIns} />
        <CheckInRemindersCard
          profile={profile}
          onToggle={handleToggleReminder}
          saving={saving}
          answered={checkedWindowsToday(checkIns, now)}
        />
      </div>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center gap-2">
          <BatteryCharging className="h-4 w-4 text-teal" />
          <h2 className="font-display text-base font-semibold text-primary">Check-in history</h2>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Saved with a timestamp each time. Check-ins are never overwritten.
        </p>
        {loading && <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>}
        <ul className="mt-3 space-y-1">
          {!loading && checkIns.length === 0 && (
            <li className="rounded-xl bg-surface/60 px-3 py-3 text-sm text-muted-foreground">
              No check-ins yet. Log one above to start your history.
            </li>
          )}
          {checkIns.map((checkIn) => {
            const level = checkInEnergy5(checkIn) || 1;
            return (
              <li key={checkIn.id} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-surface/60">
                <span
                  className={cn(
                    "grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold",
                    ENERGY_BADGE_TONES[level],
                  )}
                >
                  {level}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-primary">
                    {new Date(checkIn.recorded_at).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                    <span className="ml-2 font-normal text-muted-foreground">{formatTime(checkIn.recorded_at)}</span>
                    <span className="ml-2 font-normal text-muted-foreground">
                      energy {level}/5 · focus {checkIn.focus_rating ?? "—"}/5
                    </span>
                  </p>
                  {checkIn.reason && <p className="truncate text-xs text-muted-foreground">{checkIn.reason}</p>}
                </div>
                <button
                  type="button"
                  aria-label="Delete check-in"
                  onClick={() => setPendingDelete(checkIn)}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent className="rounded-[20px]">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this check-in?</AlertDialogTitle>
            <AlertDialogDescription>It will stop contributing to your energy history.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCheckIn} className="bg-rose-600 hover:bg-rose-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
