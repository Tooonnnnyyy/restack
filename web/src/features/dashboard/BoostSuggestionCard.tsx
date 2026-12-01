/**
 * [INPUT]: depends on Link from @tanstack/react-router, ArrowRight/Sun from lucide-react, formatMinutes from @/lib/format,
 *          suggestBoostActivities from @/features/boost/activities
 * [OUTPUT]: provides BoostSuggestionCard and BoostSuggestionCardProps
 * [POS]: quick energy-boost card of web/src/features/dashboard, ported 1:1 from _authed-CUAgltxX.js (function Ce);
 *        rendered in the right column of DashboardPage.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Link } from "@tanstack/react-router";
import { ArrowRight, Sun } from "lucide-react";
import { suggestBoostActivities } from "@/features/boost/activities";
import { formatMinutes } from "@/lib/format";

export interface BoostSuggestionCardProps {
  energy?: number;
  focus?: number;
  minutes?: number;
  until?: string | null;
}

export function BoostSuggestionCard({
  energy = 3,
  focus = 3,
  minutes = 0,
  until = null,
}: BoostSuggestionCardProps) {
  const available = Math.max(0, minutes);
  const suggestion = (available > 0 ? suggestBoostActivities({ energy, focus, availableMinutes: available, limit: 1 }) : [])[0];

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-semibold text-primary">Boost my energy</h2>
        <span className="inline-flex items-center gap-1 rounded-full bg-teal-tint px-2 py-0.5 text-[11px] font-semibold text-teal">
          <Sun className="h-3 w-3" /> {available > 0 ? formatMinutes(available) : "no gap"}
        </span>
      </div>
      {suggestion ? (
        <>
          <p className="mt-3 text-sm font-medium text-primary">{suggestion.name}</p>
          <p className="mt-1 text-xs leading-snug text-muted-foreground">{suggestion.detail}</p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {suggestion.minutes} min{until ? ` — before ${until}` : ""}. Self-reported effects only, not medical
            advice.
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          No gap long enough for a reset right now. A two-minute pause still counts.
        </p>
      )}
      <Link
        to="/boost"
        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-lavender hover:text-primary"
      >
        See all options <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </section>
  );
}
