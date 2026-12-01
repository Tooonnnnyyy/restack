/**
 * [INPUT]: depends on parseShortcutPayload/saveSamples from @/features/health/store, TanStack navigate
 * [OUTPUT]: provides ImportPage (route /import) — receives health data from the iPhone Shortcut via the URL fragment
 * [POS]: inbound door of web/src/features/health. The fragment (#d=...) is never sent to any server; this page reads it,
 *        saves the samples locally, clears the URL and moves on to Body data.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { parseShortcutPayload, saveSamples } from "@/features/health/store";

export function ImportPage() {
  const navigate = useNavigate();
  const [message, setMessage] = useState("Reading data from your Shortcut…");

  useEffect(() => {
    const hash = window.location.hash;
    window.history.replaceState(null, "", window.location.pathname);
    (async () => {
      try {
        const rows = parseShortcutPayload(hash);
        const added = await saveSamples(rows);
        setMessage(`Saved ${added} new readings.`);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Could not read the Shortcut data.");
      }
      window.setTimeout(() => navigate({ to: "/health" }), 1200);
    })();
  }, [navigate]);

  return <div className="flex min-h-[50vh] items-center justify-center p-6 text-sm text-muted-foreground">{message}</div>;
}
