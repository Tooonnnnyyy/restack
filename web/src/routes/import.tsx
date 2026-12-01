/**
 * [INPUT]: depends on parseShortcutPayload/saveSamples from @/features/health/store, importAppleEvents from
 *          @/features/calendar/sync, TanStack navigate, shadcn Button
 * [OUTPUT]: provides ImportPage (route /import) — the landing page of the Apple bridge Shortcut
 * [POS]: inbound door for Apple Health (steps, exercise, sleep, heart rate, HRV) and Apple Calendar events.
 *        Data arrives in the URL fragment (#d=...), which no server ever sees; the student confirms before saving.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { importAppleEvents } from "@/features/calendar/sync";
import { bridgeStartedRecently } from "@/features/calendar/appleBridge";
import { formatShortDate, formatTime } from "@/lib/format";
import { parseShortcutPayload, saveSamples, type BridgePayload } from "@/features/health/store";

const METRIC_NAMES: Record<string, string> = {
  heart_rate: "heart rate",
  resting_heart_rate: "resting heart rate",
  hrv_sdnn: "HRV",
  sleep_minutes: "sleep",
  steps: "steps",
  active_energy: "active energy",
  respiratory_rate: "respiratory rate",
  exercise_minutes: "exercise",
};

export function ImportPage() {
  const navigate = useNavigate();
  const [payload, setPayload] = useState<BridgePayload | null>(null);
  const [message, setMessage] = useState("Reading data from your iPhone…");
  const [started] = useState(bridgeStartedRecently);

  useEffect(() => {
    const hash = window.location.hash;
    window.history.replaceState(null, "", window.location.pathname);
    try {
      const parsed = parseShortcutPayload(hash);
      if (!parsed.samples.length && !parsed.events.length) setMessage("The Shortcut sent no data.");
      else setPayload(parsed);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not read the Shortcut data.");
    }
  }, []);

  if (!payload) return <div className="flex min-h-[50vh] items-center justify-center p-6 text-sm text-muted-foreground">{message}</div>;

  const metrics = [...new Set(payload.samples.map((r) => METRIC_NAMES[r.metric] ?? r.metric))];
  const save = async () => {
    const added = await saveSamples(payload.samples);
    const events = payload.events.length ? await importAppleEvents(payload.events, { replace: started }) : 0;
    setPayload(null);
    setMessage(`Saved ${added} health readings${events ? ` and ${events} calendar events` : ""}.`);
    window.setTimeout(() => navigate({ to: "/" }), 1000);
  };

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-display text-xl font-bold text-primary">Connect your iPhone data?</p>
      <p className="text-sm text-muted-foreground">
        {payload.samples.length > 0 && `Apple Health: ${metrics.join(", ")}. `}
        {payload.events.length > 0 && `Apple Calendar: ${payload.events.length} events.`}
      </p>
      {!started && (
        <p className="rounded-2xl border border-lavender/40 bg-lavender-tint/60 px-4 py-3 text-left text-sm">
          This link was not started from PULSE on this device. Save only if you just ran PULSE Bridge on your own iPhone. Calendar
          events will be added, never replaced.
        </p>
      )}
      <details className="w-full rounded-2xl border border-border bg-card p-3 text-left text-sm">
        <summary className="cursor-pointer font-medium">See everything that arrived</summary>
        <ul className="mt-2 space-y-1 text-muted-foreground">
          {payload.samples.map((r) => (
            <li key={`${r.metric}${r.start_at}`}>
              {METRIC_NAMES[r.metric] ?? r.metric}: {r.value} {r.unit} · {formatShortDate(r.start_at)}
            </li>
          ))}
          {payload.events.map((e) => (
            <li key={e.external_id}>
              {formatShortDate(e.start_time)} {formatTime(e.start_time)} · {e.title}
            </li>
          ))}
        </ul>
      </details>
      <div className="flex gap-2">
        <Button onClick={save}>Save</Button>
        <Button variant="ghost" onClick={() => navigate({ to: "/" })}>
          Discard
        </Button>
      </div>
    </div>
  );
}
