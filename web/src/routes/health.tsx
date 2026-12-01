/**
 * [INPUT]: depends on health store/readiness/appleHealth, HeartRateScan, PageHeader, recharts, shadcn Button/Progress
 * [OUTPUT]: provides HealthPage (route /health, "Body data")
 * [POS]: the body-signal hub of PULSE: readiness score with contributors, live heart rate, Apple Health / Apple Watch
 *        import, the iPhone Shortcut link, and 14-day charts. Readiness feeds the energy curve via features/pulse/store.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Apple, Smartphone, Upload } from "lucide-react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { HealthSample } from "@/data/types";
import { cn } from "@/lib/utils";
import { formatShortDate } from "@/lib/format";
import { HeartRateScan } from "@/features/health/HeartRateScan";
import { readAppleHealthExport } from "@/features/health/appleHealth";
import { computeReadiness } from "@/features/health/readiness";
import { loadSamples, saveSamples, shortcutKey } from "@/features/health/store";

const SHORTCUT_GUIDE = "https://github.com/Tooonnnnyyy/restack/blob/main/docs/APPLE-HEALTH-SHORTCUT.md";

function daily(samples: HealthSample[], metric: HealthSample["metric"], reduce: "avg" | "max" | "sum") {
  const days = new Map<string, number[]>();
  for (const s of samples.filter((x) => x.metric === metric)) {
    const key = new Date(s.start_at).toDateString();
    days.set(key, [...(days.get(key) ?? []), Number(s.value)]);
  }
  return [...days.entries()]
    .map(([key, values]) => ({
      day: formatShortDate(key),
      at: new Date(key).getTime(),
      value: Math.round(
        reduce === "sum" ? values.reduce((a, b) => a + b, 0) : reduce === "max" ? Math.max(...values) : values.reduce((a, b) => a + b, 0) / values.length,
      ),
    }))
    .sort((a, b) => a.at - b.at)
    .slice(-14);
}

export function HealthPage() {
  const [samples, setSamples] = useState<HealthSample[]>([]);
  const [importing, setImporting] = useState<number | null>(null);

  const refresh = useCallback(async () => setSamples(await loadSamples(30).catch(() => [])), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const readiness = useMemo(() => computeReadiness(samples), [samples]);
  const heart = useMemo(() => daily(samples, "resting_heart_rate", "avg"), [samples]);
  const sleep = useMemo(() => daily(samples, "sleep_minutes", "max").map((d) => ({ ...d, value: Math.round((d.value / 60) * 10) / 10 })), [samples]);

  const importFile = async (file: File) => {
    setImporting(0);
    try {
      const rows = await readAppleHealthExport(file, { days: 60, onProgress: (f) => setImporting(Math.round(f * 100)) });
      const added = await saveSamples(rows);
      toast.success(added ? `Imported ${added} new readings from Apple Health.` : "Everything in this export was already here.");
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed.");
    } finally {
      setImporting(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader title="Body data" subtitle="Sleep, heart rate and HRV from your Apple Watch, iPhone or camera shape today's energy plan. Everything stays on this device." />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Readiness today</p>
          {readiness ? (
            <>
              <div className="mt-3 flex items-end gap-3">
                <p className="font-display text-5xl font-bold text-primary tabular-nums">{readiness.score}</p>
                <span
                  className={cn(
                    "mb-2 rounded-full px-3 py-1 text-sm font-semibold",
                    readiness.label === "Push" ? "bg-energy-high text-energy-high-ink" : readiness.label === "Steady" ? "bg-energy-mid text-energy-mid-ink" : "bg-energy-low text-energy-low-ink",
                  )}
                >
                  {readiness.label}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{readiness.advice}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {readiness.contributors.map((c) => (
                  <div key={c.key} className="rounded-2xl border border-border bg-surface/60 p-3">
                    <p className="text-xs text-muted-foreground">{c.label}</p>
                    <p className="font-semibold">{c.value}</p>
                    <Progress value={c.score} className="mt-2 h-1.5" />
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No body data yet. Import Apple Health, run the iPhone Shortcut, or do a 30-second camera scan.</p>
          )}
        </div>
        <HeartRateScan onSaved={refresh} />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <Apple className="h-4 w-4" /> Apple Health & Apple Watch
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            On your iPhone: Health › your profile › Export All Health Data. Choose the export.zip here. The last 60 days are read on this device.
          </p>
          {importing !== null ? (
            <Progress value={importing} className="mt-4" />
          ) : (
            <Button asChild className="mt-4">
              <label>
                <Upload /> Choose export.zip
                <input type="file" accept=".zip,.xml,application/zip,text/xml" className="sr-only" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
              </label>
            </Button>
          )}
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <Smartphone className="h-4 w-4" /> Daily sync with an iPhone Shortcut
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            A Shortcut reads last night's sleep, resting heart rate and HRV from Apple Health and opens PULSE with them. Run it each morning, or let an automation run it when you turn off your alarm.
          </p>
          <p className="mt-3 text-sm">
            Your Shortcut key: <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs">{shortcutKey()}</code>
          </p>
          <Button variant="outline" asChild className="mt-4">
            <a href={SHORTCUT_GUIDE} target="_blank" rel="noreferrer">
              Set up the Shortcut
            </a>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Sleep (hours)</p>
          <div className="mt-3 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sleep}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={11} />
                <YAxis tickLine={false} axisLine={false} fontSize={11} width={28} />
                <Tooltip />
                <Bar dataKey="value" name="Sleep (h)" fill="hsl(var(--chart-1))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Resting heart rate (bpm)</p>
          <div className="mt-3 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={heart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={11} />
                <YAxis tickLine={false} axisLine={false} fontSize={11} width={28} domain={["dataMin - 3", "dataMax + 3"]} />
                <Tooltip />
                <Line dataKey="value" name="Resting HR" stroke="hsl(var(--chart-2))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
