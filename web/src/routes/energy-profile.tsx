/**
 * [INPUT]: depends on useNavigate, useAuth, entities, PageHeader, Button/Input/Label, DayPartRatingRow, pulse model/store, lucide icons, sonner
 * [OUTPUT]: provides EnergyProfilePage (route "/energy-profile")
 * [POS]: onboarding and energy profile editor route of web/src/routes, ported from energy-profile-gyXwIrdF.js; saves wake/sleep, preferred study periods, day-part ratings and rebuilds predictions
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { MoonStar, Sun, SunMedium, Sunrise, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/data/auth";
import { entities } from "@/data/entities";
import type { UserProfile } from "@/data/types";
import { DayPartRatingRow } from "@/features/energy/DayPartRatingRow";
import { asArray, DAY_WINDOWS, inferChronotype } from "@/features/pulse/model";
import { ensureProfile, refreshPredictions } from "@/features/pulse/store";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------- constants --- */
interface EnergyProfileForm {
  wake_time: string;
  sleep_time: string;
  morning_energy: number;
  afternoon_energy: number;
  evening_energy: number;
  study_periods: string[];
}

const DEFAULTS: EnergyProfileForm = {
  wake_time: "07:30",
  sleep_time: "23:30",
  morning_energy: 3,
  afternoon_energy: 3,
  evening_energy: 3,
  study_periods: ["morning"],
};

type DayPartKey = "morning_energy" | "afternoon_energy" | "evening_energy";

const DAY_PARTS: { key: DayPartKey; label: string; hint: string; Icon: LucideIcon }[] = [
  { key: "morning_energy", label: "Morning", hint: "Within 2 hours of waking", Icon: Sunrise },
  { key: "afternoon_energy", label: "Afternoon", hint: "Roughly 2pm – 6pm", Icon: Sun },
  { key: "evening_energy", label: "Evening", hint: "After 6pm", Icon: MoonStar },
];

/* ------------------------------------------------------------------ page --- */
export function EnergyProfilePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [form, setForm] = useState<EnergyProfileForm>(DEFAULTS);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const existing = await ensureProfile(user);
      if (!active) return;
      setProfile(existing);
      setForm({
        wake_time: existing?.wake_time || DEFAULTS.wake_time,
        sleep_time: existing?.sleep_time || DEFAULTS.sleep_time,
        morning_energy: existing?.morning_energy || DEFAULTS.morning_energy,
        afternoon_energy: existing?.afternoon_energy || DEFAULTS.afternoon_energy,
        evening_energy: existing?.evening_energy || DEFAULTS.evening_energy,
        study_periods: existing?.study_periods?.length ? existing.study_periods : DEFAULTS.study_periods,
      });
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const updateField = <K extends keyof EnergyProfileForm>(key: K, value: EnergyProfileForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const toggleStudyPeriod = (periodKey: string) =>
    setForm((prev) => ({
      ...prev,
      study_periods: prev.study_periods.includes(periodKey)
        ? prev.study_periods.filter((item) => item !== periodKey)
        : [...prev.study_periods, periodKey],
    }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const { morning_energy, afternoon_energy, evening_energy } = form;
      const payload = {
        ...form,
        chronotype: inferChronotype(morning_energy, afternoon_energy, evening_energy),
        baseline_energy: Math.round(((morning_energy + afternoon_energy + evening_energy) / 3) * 2),
      };
      const saved = profile?.id
        ? await entities.UserProfile.update(profile.id, payload)
        : await entities.UserProfile.create({ ...payload, display_name: user?.full_name || "Student" });
      const checkIns = asArray(await entities.EnergyCheckIn.list("-recorded_at", 200));
      await refreshPredictions(saved, checkIns);
      toast.success("Energy profile saved");
      await navigate({ to: "/energy" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        title="Your energy profile"
        subtitle="A few answers build your starting estimate. You can change them any time."
      />

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="font-display text-base font-semibold text-primary">Your typical day</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="wake-time">Usual wake-up time</Label>
            <Input
              id="wake-time"
              type="time"
              value={form.wake_time}
              onChange={(e) => updateField("wake_time", e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sleep-time">Usual bedtime</Label>
            <Input
              id="sleep-time"
              type="time"
              value={form.sleep_time}
              onChange={(e) => updateField("sleep_time", e.target.value)}
              className="rounded-xl"
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="font-display text-base font-semibold text-primary">When do you like to study?</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Pick every period that usually works for you.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {DAY_WINDOWS.map((windowDef) => {
            const selected = form.study_periods.includes(windowDef.key);
            return (
              <button
                key={windowDef.key}
                type="button"
                onClick={() => toggleStudyPeriod(windowDef.key)}
                aria-pressed={selected}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors",
                  selected
                    ? "border-lavender bg-lavender-tint text-primary"
                    : "border-border bg-card text-muted-foreground hover:bg-surface/60",
                )}
              >
                <span className="text-sm font-medium">{windowDef.label}</span>
                <span className="text-[11px]">{windowDef.hint}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
        <div className="flex items-center gap-2">
          <SunMedium className="h-4 w-4 text-lavender" />
          <h2 className="font-display text-base font-semibold text-primary">Your energy through the day</h2>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Rate how you usually feel, 1 (empty) to 5 (charged).
        </p>
        <div className="mt-3 space-y-2">
          {DAY_PARTS.map((part) => (
            <DayPartRatingRow
              key={part.key}
              label={part.label}
              hint={part.hint}
              Icon={part.Icon}
              value={form[part.key]}
              onChange={(value) => updateField(part.key, value)}
            />
          ))}
        </div>
      </section>

      <div className="rounded-2xl bg-surface/70 px-4 py-3 text-xs text-muted-foreground">
        This is an estimate of your own reported pattern — not a physiological measurement. PULSE refines it as you
        check in.
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          onClick={handleSave}
          disabled={saving || loading}
          className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {saving ? "Saving…" : "Save and build my curve"}
        </Button>
        <Button variant="outline" onClick={() => void navigate({ to: "/energy" })} className="rounded-xl">
          Cancel
        </Button>
      </div>
    </div>
  );
}
