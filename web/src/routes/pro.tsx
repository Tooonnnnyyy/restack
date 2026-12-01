/**
 * [INPUT]: depends on ./features/pro/plan, ensureProfile, PageHeader, shadcn Button
 * [OUTPUT]: provides ProPage (route /pro)
 * [POS]: pricing page of PULSE ("Take My Money"): Free vs Pro at $3/month for students, with a one-time 14-day trial
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useState } from "react";
import { Check, Crown } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import type { UserProfile } from "@/data/types";
import { formatShortDate } from "@/lib/format";
import { ensureProfile } from "@/features/pulse/store";
import { isPro, PRICE, PRO_FEATURES, startTrial } from "@/features/pro/plan";

const FREE = ["Energy check-ins and your predicted curve", "Tasks, schedule and the 'work on now' pick", "Breathe hub and on-device search", "Streaks, levels and achievements"];

export function ProPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    ensureProfile().then(setProfile).catch(() => undefined);
  }, []);

  const pro = isPro(profile);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader title="PULSE Pro" subtitle={`Student price: $${PRICE.monthly}/month. About a third of what energy planners usually charge.`} />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Free</p>
          <p className="mt-2 font-display text-3xl font-bold">$0</p>
          <ul className="mt-4 space-y-2 text-sm">
            {FREE.map((f) => (
              <li key={f} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal" /> {f}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-lavender/50 bg-lavender-tint/40 p-6 shadow-lift">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-accent-foreground">
            <Crown className="h-4 w-4" /> Pro
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-primary">
            ${PRICE.monthly}
            <span className="text-base font-medium text-muted-foreground">/month</span>
          </p>
          <ul className="mt-4 space-y-3 text-sm">
            {PRO_FEATURES.map((f) => (
              <li key={f.title} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  <span className="font-semibold">{f.title}.</span> <span className="text-muted-foreground">{f.detail}</span>
                </span>
              </li>
            ))}
          </ul>
          {pro ? (
            <p className="mt-6 rounded-2xl bg-card px-4 py-3 text-sm">
              You are on Pro{profile?.pro_until ? ` until ${formatShortDate(profile.pro_until)}` : ""}.
            </p>
          ) : (
            <Button
              className="mt-6 w-full"
              disabled={busy || profile?.trial_used}
              onClick={async () => {
                setBusy(true);
                try {
                  setProfile(await startTrial());
                  toast.success("Pro trial started: 14 days, no card needed.");
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Could not start the trial.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {profile?.trial_used ? "Trial used" : "Start 14-day free trial"}
            </Button>
          )}
          <p className="mt-3 text-xs text-muted-foreground">Card payments are not switched on yet. The trial needs no card and ends by itself.</p>
        </div>
      </div>
    </div>
  );
}
