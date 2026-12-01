/**
 * [INPUT]: depends on Switch from @/components/ui/switch, DAY_WINDOWS from @/features/pulse/model, DayWindow/UserProfile types
 * [OUTPUT]: provides CheckInRemindersCard and CheckInRemindersCardProps
 * [POS]: per-window reminder toggles of web/src/features/energy, ported from energy-DY2Ste_U.js; rendered on EnergyPage
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Switch } from "@/components/ui/switch";
import type { DayWindow, UserProfile } from "@/data/types";
import { DAY_WINDOWS } from "@/features/pulse/model";

export interface CheckInRemindersCardProps {
  profile: UserProfile | null;
  onToggle: (windowKey: DayWindow, enabled: boolean) => void;
  saving?: boolean;
  answered?: DayWindow[];
}

export function CheckInRemindersCard({
  profile,
  onToggle,
  saving,
  answered = [],
}: CheckInRemindersCardProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-base font-semibold text-primary">Check-in reminders</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Shown when you open PULSE inside an enabled window — only if you haven&apos;t checked in yet.
      </p>
      <ul className="mt-3 space-y-1">
        {DAY_WINDOWS.map((windowDef) => {
          const enabled = profile?.[`reminder_${windowDef.key}`] !== false;
          const isAnswered = answered.includes(windowDef.key);
          return (
            <li key={windowDef.key} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-surface/60">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-primary">
                  {windowDef.label}
                  {isAnswered && <span className="ml-2 text-[11px] font-semibold text-teal">Checked in</span>}
                </p>
                <p className="text-xs text-muted-foreground">{windowDef.hint}</p>
              </div>
              <Switch
                checked={enabled}
                disabled={saving}
                onCheckedChange={(checked) => onToggle(windowDef.key, checked)}
                aria-label={`${windowDef.label} reminder`}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
