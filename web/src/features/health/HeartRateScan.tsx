/**
 * [INPUT]: depends on measureHeartRate (./ppg), connectHeartRateMonitor/bluetoothSupported (./bluetoothHr), saveSamples (./store)
 * [OUTPUT]: provides HeartRateScan({ onSaved }) — 30-second camera scan or a live Bluetooth monitor, saved as heart_rate samples
 * [POS]: live-measurement card of web/src/features/health, shown on the Body data page
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useRef, useState } from "react";
import { Bluetooth, Camera, HeartPulse } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { measureHeartRate } from "./ppg";
import { bluetoothSupported, connectHeartRateMonitor } from "./bluetoothHr";
import { saveSamples } from "./store";

export function HeartRateScan({ onSaved }: { onSaved: () => void }) {
  const [progress, setProgress] = useState<number | null>(null);
  const [finger, setFinger] = useState(false);
  const [bpm, setBpm] = useState<number | null>(null);
  const [live, setLive] = useState<{ name: string; disconnect: () => void } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const lastSaved = useRef(0);

  const save = async (value: number, source: string, device: string | null) => {
    await saveSamples([{ metric: "heart_rate", value, unit: "bpm", start_at: new Date().toISOString(), end_at: null, source, device }]);
    onSaved();
  };

  const scan = async () => {
    abort.current = new AbortController();
    setProgress(0);
    try {
      const result = await measureHeartRate({
        seconds: 30,
        signal: abort.current.signal,
        onProgress: (fraction, detected) => {
          setProgress(Math.round(fraction * 100));
          setFinger(detected);
        },
      });
      setBpm(result.bpm);
      await save(result.bpm, "camera_scan", "Phone camera");
      toast.success(`${result.bpm} bpm saved${result.confidence < 0.5 ? " (low confidence — try again in brighter light)" : ""}.`);
    } catch (error) {
      if ((error as DOMException).name !== "AbortError") toast.error(error instanceof Error ? error.message : "Scan failed.");
    } finally {
      setProgress(null);
    }
  };

  const connect = async () => {
    try {
      const monitor = await connectHeartRateMonitor((value) => {
        setBpm(value);
        if (Date.now() - lastSaved.current > 60_000) {
          lastSaved.current = Date.now();
          save(value, "bluetooth", monitor.name).catch(() => undefined);
        }
      });
      setLive(monitor);
      toast.success(`Connected to ${monitor.name}.`);
    } catch (error) {
      if ((error as DOMException).name !== "NotFoundError") toast.error(error instanceof Error ? error.message : "Could not connect.");
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        <HeartPulse className="h-4 w-4" /> Heart rate now
      </div>
      <p className="mt-3 font-display text-4xl font-bold text-primary tabular-nums">{bpm ?? "—"} <span className="text-base font-medium text-muted-foreground">bpm</span></p>
      {progress !== null ? (
        <div className="mt-4 space-y-2">
          <Progress value={progress} />
          <p className="text-sm text-muted-foreground">{finger ? "Hold still…" : "Cover the rear camera and flash with your fingertip."}</p>
          <Button variant="ghost" size="sm" onClick={() => abort.current?.abort()}>
            Cancel
          </Button>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={scan}>
            <Camera /> 30-second scan
          </Button>
          {bluetoothSupported() &&
            (live ? (
              <Button variant="outline" onClick={() => { live.disconnect(); setLive(null); }}>
                <Bluetooth /> Disconnect {live.name}
              </Button>
            ) : (
              <Button variant="outline" onClick={connect}>
                <Bluetooth /> Connect a monitor
              </Button>
            ))}
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">No wearable needed. Video frames are read on this device and thrown away.</p>
    </div>
  );
}
