/**
 * [INPUT]: depends on CalendarClock, LoaderCircle, Plug, RefreshCw from lucide-react, Button from @/components/ui/button
 * [OUTPUT]: provides DemoCalendarBanner and DemoCalendarBannerProps
 * [POS]: demo Google Calendar connection card of web/src/features/schedule, ported 1:1 from schedule-DOKhKzRk.js (Me, Ne);
 *        rendered at the top of SchedulePage to connect, refresh, or disconnect the sample timetable.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { CalendarClock, LoaderCircle, Plug, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface DemoCalendarBannerProps {
  connected: boolean;
  busy: boolean;
  onRefresh: () => void;
  onDisconnect: () => void;
  onConnect: () => void;
}

function GoogleCalendarIcon() {
  return (
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-card shadow-sm">
      <svg viewBox="0 0 48 48" className="h-6 w-6" aria-hidden="true">
        <rect x="8" y="10" width="32" height="30" rx="5" fill="#4285F4" />
        <rect x="8" y="10" width="32" height="9" rx="5" fill="#1967D2" />
        <rect x="14" y="24" width="7" height="6" rx="1.5" fill="#FFFFFF" />
        <rect x="24" y="24" width="7" height="6" rx="1.5" fill="#FBBC05" />
        <rect x="14" y="33" width="7" height="4" rx="1.5" fill="#EA4335" />
        <rect x="24" y="33" width="7" height="4" rx="1.5" fill="#34A853" />
      </svg>
    </span>
  );
}

export function DemoCalendarBanner({
  connected,
  busy,
  onRefresh,
  onDisconnect,
  onConnect,
}: DemoCalendarBannerProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <GoogleCalendarIcon />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold text-primary">Google Calendar</h2>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                Demo
              </span>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-medium text-teal">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" />
              {connected ? "Connected · Demo Mode — Sample Calendar Data" : "Not connected · sample data available"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {connected ? (
            <>
              <Button variant="outline" size="sm" onClick={onRefresh} disabled={busy} className="rounded-xl">
                {busy ? (
                  <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-1.5 h-4 w-4" />
                )}
                Refresh calendar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onDisconnect}
                disabled={busy}
                className="rounded-xl text-muted-foreground hover:text-rose-600"
              >
                Disconnect
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              onClick={onConnect}
              disabled={busy}
              className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {busy ? (
                <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Plug className="mr-1.5 h-4 w-4" />
              )}
              Connect demo calendar
            </Button>
          )}
        </div>
      </div>
      <p className="flex items-start gap-2 border-t border-border bg-surface/60 px-5 py-3 text-[11px] leading-relaxed text-muted-foreground">
        <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lavender" />
        <span>
          Simulated connection for demonstration. No Google account is linked — nothing is read from or written to a
          real calendar. These events are a sample University of Ottawa timetable you can edit, and PULSE plans around
          them exactly as it would around a real one.
        </span>
      </p>
    </section>
  );
}
