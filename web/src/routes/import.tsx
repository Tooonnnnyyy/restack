/**
 * [INPUT]: depends on parseShortcutPayload/saveSamples from @/features/health/store, TanStack navigate, shadcn Button
 * [OUTPUT]: provides ImportPage (route /import) — receives health data from the iPhone Shortcut via the URL fragment
 * [POS]: inbound door of web/src/features/health. The fragment (#d=...) is never sent to any server. The payload must
 *        carry this device's Shortcut key, and the student confirms before anything is saved.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import type { NewSample } from "@/features/health/appleHealth";
import { parseShortcutPayload, saveSamples } from "@/features/health/store";

const METRIC_NAMES: Record<string, string> = {
  heart_rate: "heart rate",
  resting_heart_rate: "resting heart rate",
  hrv_sdnn: "HRV",
  sleep_minutes: "sleep",
  steps: "steps",
  active_energy: "active energy",
  respiratory_rate: "respiratory rate",
};

export function ImportPage() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<NewSample[] | null>(null);
  const [message, setMessage] = useState("Reading data from your Shortcut…");

  useEffect(() => {
    const hash = window.location.hash;
    window.history.replaceState(null, "", window.location.pathname);
    try {
      const parsed = parseShortcutPayload(hash);
      setRows(parsed);
      if (!parsed.length) setMessage("The Shortcut sent no readings.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not read the Shortcut data.");
    }
  }, []);

  const metrics = rows ? [...new Set(rows.map((r) => METRIC_NAMES[r.metric] ?? r.metric))] : [];

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      {rows && rows.length > 0 ? (
        <>
          <p className="font-display text-xl font-bold text-primary">Save {rows.length} readings?</p>
          <p className="text-sm text-muted-foreground">From your iPhone Shortcut: {metrics.join(", ")}.</p>
          <div className="flex gap-2">
            <Button
              onClick={async () => {
                const added = await saveSamples(rows);
                setRows(null);
                setMessage(`Saved ${added} new readings.`);
                window.setTimeout(() => navigate({ to: "/health" }), 900);
              }}
            >
              Save
            </Button>
            <Button variant="ghost" onClick={() => navigate({ to: "/health" })}>
              Discard
            </Button>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{message}</p>
      )}
    </div>
  );
}
