/**
 * [INPUT]: depends on Button from @/components/ui/button and BOOST_CATEGORIES/BoostActivity/ActivityHistorySummary from ./activities
 * [OUTPUT]: provides ActivityCard and ActivityCardProps
 * [POS]: single-activity recommendation card of web/src/features/boost, ported from boost-DRdCKXLA.js; rendered in BoostPage
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Button } from "@/components/ui/button";
import { BOOST_CATEGORIES, type ActivityHistorySummary, type BoostActivity } from "./activities";

export interface ActivityCardItem extends BoostActivity {
  past?: ActivityHistorySummary;
}

export interface ActivityCardProps {
  activity: ActivityCardItem;
  reason?: string;
  onStart: () => void;
  busy?: boolean;
}

export function ActivityCard({ activity, reason, onStart, busy }: ActivityCardProps) {
  const past = activity.past;
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-sm font-semibold text-primary">{activity.name}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {BOOST_CATEGORIES[activity.category] || "Activity"} · {activity.minutes} min
          </p>
        </div>
        <Button size="sm" onClick={onStart} disabled={busy} className="shrink-0 rounded-lg">
          Start
        </Button>
      </div>
      <p className="mt-2 text-xs leading-snug text-muted-foreground">{activity.detail}</p>
      {reason && <p className="mt-2 text-[11px] font-medium text-accent-foreground">{reason}</p>}
      {past && past.count >= 2 && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Your own logs: {past.before.toFixed(1)} → {past.after.toFixed(1)} over {past.count} sessions.
        </p>
      )}
      {activity.caution && (
        <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-[11px] leading-snug text-amber-800">
          {activity.caution}
        </p>
      )}
    </div>
  );
}
