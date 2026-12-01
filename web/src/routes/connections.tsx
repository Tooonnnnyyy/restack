/**
 * [INPUT]: depends on calendar sync/google/ics modules, store demo-calendar helpers, useAuth, PageHeader, shadcn Button
 * [OUTPUT]: provides ConnectionsPage (route /connections)
 * [POS]: integration hub of PULSE: Google Calendar (two-way: read events, write study blocks), Apple Calendar / any .ics
 *        (import, and one-tap export of the study plan), the sample timetable switch, and a pointer to Body data.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarDays, CalendarPlus, Check, HeartPulse, RefreshCw, Smartphone, Trash2, Upload } from "lucide-react";
import { APPLE_BRIDGE_GUIDE, APPLE_BRIDGE_URL, isIPhone, markBridgeStarted } from "@/features/calendar/appleBridge";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { CalendarConnection, UserProfile } from "@/data/types";
import { useAuth } from "@/data/auth";
import { formatShortDate, formatTime } from "@/lib/format";
import { addGoogleEvent, googleCalendarConfigured, requestGoogleAccess } from "@/features/calendar/google";
import { buildIcs, downloadIcs } from "@/features/calendar/ics";
import { importIcsFile, listConnections, planExportItems, removeConnection, syncGoogle } from "@/features/calendar/sync";
import { disconnectDemoCalendar, ensureProfile, reconnectDemoCalendar } from "@/features/pulse/store";

const card = "rounded-2xl border border-border bg-card p-5 shadow-soft";
const label = "text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground";

export function ConnectionsPage() {
  const { user } = useAuth();
  const [connections, setConnections] = useState<CalendarConnection[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [rows, p] = await Promise.all([listConnections().catch(() => []), ensureProfile(user).catch(() => null)]);
    setConnections(rows);
    setProfile(p);
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const run = async (key: string, task: () => Promise<string>) => {
    setBusy(key);
    try {
      toast.success(await task());
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  };

  const google = connections.find((c) => c.provider === "google");
  const files = connections.filter((c) => c.provider === "ics");
  const apple = connections.find((c) => c.provider === "apple");

  const exportPlan = () =>
    run("export", async () => {
      const items = await planExportItems(14);
      if (!items.length) return "No scheduled study blocks or deadlines in the next two weeks yet.";
      downloadIcs(buildIcs(items));
      return `Exported ${items.length} items. Open the file to add them to Apple Calendar.`;
    });

  const pushToGoogle = () =>
    run("push", async () => {
      const items = (await planExportItems(7)).filter((i) => i.uid.startsWith("block-"));
      if (!items.length) return "No scheduled study blocks this week.";
      for (const item of items) await addGoogleEvent(item);
      return `Added ${items.length} study blocks to Google Calendar.`;
    });

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader title="Connections" subtitle="Bring in your real timetable and send your study plan back to the calendar you already use." />

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className={label}>Google Calendar</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {google?.last_synced_at
                ? `Last synced ${formatShortDate(google.last_synced_at)} at ${formatTime(google.last_synced_at)}.`
                : "Read your classes and plans, then write PULSE study blocks back as events."}
            </p>
            {!googleCalendarConfigured && (
              <p className="mt-2 text-xs text-muted-foreground">Turning on soon: the Google sign-in for calendars is waiting for one owner approval.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!googleCalendarConfigured || busy !== null}
              onClick={() =>
                run("google", async () => {
                  await requestGoogleAccess(true);
                  return `Synced ${await syncGoogle()} events from Google Calendar.`;
                })
              }
            >
              {google ? <RefreshCw /> : <CalendarDays />} {google ? "Sync now" : "Connect Google Calendar"}
            </Button>
            {google && (
              <>
                <Button variant="outline" disabled={busy !== null} onClick={pushToGoogle}>
                  <CalendarPlus /> Add study blocks
                </Button>
                <Button variant="ghost" size="icon" aria-label="Disconnect Google Calendar" onClick={() => run("rm", async () => (await removeConnection(google.id), "Disconnected."))}>
                  <Trash2 />
                </Button>
              </>
            )}
          </div>
        </div>
      </section>

      <section className={`${card} flex flex-wrap items-start justify-between gap-3`}>
        <div className="max-w-xl">
          <p className={label}>Apple Calendar + Apple Health</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {apple?.last_synced_at
              ? `Last synced ${formatShortDate(apple.last_synced_at)} at ${formatTime(apple.last_synced_at)}.`
              : "One tap on your iPhone, then Allow. PULSE gets your Apple Calendar (including Google or school calendars on that phone) plus steps, workouts, sleep and heart rate, every morning."}
          </p>
        </div>
        {APPLE_BRIDGE_URL ? (
          <Button asChild>
            <a href={APPLE_BRIDGE_URL} onClick={markBridgeStarted}>
              <Smartphone /> {isIPhone() ? (apple ? "Sync now" : "Connect") : "Open on your iPhone"}
            </a>
          </Button>
        ) : (
          <Button variant="outline" asChild>
            <a href={APPLE_BRIDGE_GUIDE} target="_blank" rel="noreferrer">
              <Smartphone /> Set up the iPhone link
            </a>
          </Button>
        )}
      </section>

      <section className={`${card} flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <p className={label}>Sample timetable</p>
          <p className="mt-2 text-sm text-muted-foreground">A demo uOttawa week so you can try PULSE before connecting a real calendar.</p>
        </div>
        <Switch
          checked={profile?.demo_calendar_connected !== false}
          disabled={!profile || busy !== null}
          onCheckedChange={(on) =>
            run("demo", async () => {
              if (on) await reconnectDemoCalendar(profile);
              else await disconnectDemoCalendar(profile);
              return on ? "Sample timetable on." : "Sample timetable off.";
            })
          }
          aria-label="Sample timetable"
        />
      </section>

      <section className={`${card} flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <p className={label}>Apple Watch & body data</p>
          <p className="mt-2 text-sm text-muted-foreground">Sleep, resting heart rate and HRV tune your energy curve.</p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/health">
            <HeartPulse /> Open Body data
          </Link>
        </Button>
      </section>
      <details className="rounded-2xl border border-border bg-card p-5">
        <summary className="cursor-pointer text-sm font-medium text-muted-foreground">Other ways: calendar files</summary>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-sm font-medium">Import a calendar</p>
            <p className="mt-1 text-sm text-muted-foreground">Export your timetable as .ics (Calendar on Mac: File › Export; most school portals offer it) and choose it here. Recurring classes are expanded.</p>
            <Button asChild variant="outline" className="mt-3" disabled={busy !== null}>
              <label>
                <Upload /> Choose .ics file
                <input
                  type="file"
                  accept=".ics,text/calendar"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) run("ics", async () => `Imported ${await importIcsFile(file)} events from ${file.name}.`);
                    e.target.value = "";
                  }}
                />
              </label>
            </Button>
          </div>
          <div>
            <p className="text-sm font-medium">Send your plan to Apple Calendar</p>
            <p className="mt-1 text-sm text-muted-foreground">Exports the next two weeks of study blocks and deadlines with 10-minute reminders. On iPhone, tap the file and choose Add All.</p>
            <Button className="mt-3" disabled={busy !== null} onClick={exportPlan}>
              <CalendarPlus /> Export study plan
            </Button>
          </div>
        </div>
        {files.length > 0 && (
          <ul className="mt-4 divide-y divide-border rounded-2xl border border-border">
            {files.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                <span className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-teal" /> {c.label}
                  {c.last_synced_at && <span className="text-muted-foreground">· {formatShortDate(c.last_synced_at)}</span>}
                </span>
                <Button variant="ghost" size="sm" onClick={() => run("rm", async () => (await removeConnection(c.id), `Removed ${c.label}.`))}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}
