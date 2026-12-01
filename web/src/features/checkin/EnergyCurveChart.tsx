/**
 * [INPUT]: depends on recharts, formatHour from @/lib/format, checkInEnergy5/isSameDay/PredictionRow from @/features/pulse/model,
 *          EnergyCheckIn from @/data/types
 * [OUTPUT]: provides EnergyCurveChart, EnergyCurveChartProps, BusyRange
 * [POS]: hourly predicted-vs-actual energy curve of web/src/features/checkin, ported from CheckInCard-Bf0OiZ6g.js (export n);
 *        used by Dashboard and Energy pages.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useMemo } from "react";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { EnergyCheckIn } from "@/data/types";
import { checkInEnergy5, isSameDay, type PredictionRow } from "@/features/pulse/model";
import { formatHour } from "@/lib/format";

/* ---------------------------------------------------------------- types --- */
export interface BusyRange {
  startHour: number;
  endHour: number;
}

export interface EnergyCurveChartProps {
  points?: PredictionRow[];
  checkIns?: Partial<EnergyCheckIn>[];
  busy?: BusyRange[];
  now?: Date;
  height?: number;
}

interface CurvePoint {
  hour: number;
  label: string;
  predicted: number;
  actual: number | null;
  samples: number;
}

interface TooltipPayloadItem {
  dataKey?: string | number;
  value?: number | string | null;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: readonly TooltipPayloadItem[];
  label?: string | number;
}

/* --------------------------------------------------------- sub-elements --- */
function ChartTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const predicted = payload.find((entry) => entry.dataKey === "predicted");
  const actual = payload.find((entry) => entry.dataKey === "actual");
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-lift">
      <p className="font-semibold text-primary">{label}</p>
      {predicted?.value != null && (
        <p className="mt-1 text-muted-foreground">
          Predicted <span className="font-semibold text-accent-foreground">{predicted.value}%</span>
        </p>
      )}
      {actual?.value != null && (
        <p className="text-muted-foreground">
          Checked in <span className="font-semibold text-teal">{actual.value}%</span>
        </p>
      )}
    </div>
  );
}

function LegendItem({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
      <span className={swatch} />
      {label}
    </span>
  );
}

/* ---------------------------------------------------------------- chart --- */
export function EnergyCurveChart({
  points = [],
  checkIns = [],
  busy = [],
  now = new Date(),
  height = 220,
}: EnergyCurveChartProps) {
  const data = useMemo<CurvePoint[]>(() => {
    const rows: CurvePoint[] = [...points]
      .sort((a, b) => a.hour - b.hour)
      .map((point) => ({
        hour: point.hour,
        label: formatHour(point.hour),
        predicted: Math.round(point.predicted_energy * 10),
        actual: null,
        samples: 0,
      }));
    if (!rows.length) return rows;
    for (const checkIn of checkIns) {
      const rating = checkInEnergy5(checkIn);
      if (!rating || !checkIn.recorded_at || !isSameDay(checkIn.recorded_at, now)) continue;
      const hour = new Date(checkIn.recorded_at).getHours();
      const target = rows.reduce((best, row) => (Math.abs(row.hour - hour) < Math.abs(best.hour - hour) ? row : best));
      const pct = rating * 20;
      target.actual = target.samples ? Math.round(((target.actual ?? 0) * target.samples + pct) / (target.samples + 1)) : pct;
      target.samples += 1;
    }
    return rows;
  }, [points, checkIns, now]);

  if (data.length < 2) {
    return (
      <div
        className="grid place-items-center rounded-xl bg-surface/60 text-sm text-muted-foreground"
        style={{ height }}
      >
        No energy estimate yet today.
      </div>
    );
  }

  const nearestLabel = (hour: number) =>
    data.reduce((best, row) => (Math.abs(row.hour - hour) < Math.abs(best.hour - hour) ? row : best)).label;
  const nowHour = now.getHours() + now.getMinutes() / 60;
  const showNow = nowHour >= data[0].hour && nowHour <= data[data.length - 1].hour;
  const busyBands = busy
    .map((band) => ({ from: nearestLabel(band.startHour), to: nearestLabel(band.endHour) }))
    .filter((band) => band.from !== band.to);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <LegendItem swatch="h-0.5 w-4 rounded-full bg-chart-1" label="Predicted" />
        <LegendItem swatch="h-2.5 w-2.5 rounded-full bg-teal ring-2 ring-white" label="Checked in" />
        <LegendItem swatch="h-2.5 w-2.5 rounded-full bg-primary/40" label="Committed time" />
        {showNow && <LegendItem swatch="h-2.5 w-0.5 rounded-full bg-primary/60" label="Now" />}
      </div>
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -20 }}>
            <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
            {busyBands.map((band) => (
              <ReferenceArea
                key={`${band.from}-${band.to}`}
                x1={band.from}
                x2={band.to}
                fill="#0F172A"
                fillOpacity={0.045}
                stroke="none"
              />
            ))}
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={18}
              tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
              tickFormatter={(value: number) => `${value}%`}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: "hsl(var(--border))" }} />
            {showNow && (
              <ReferenceLine x={nearestLabel(nowHour)} stroke="#0F172A" strokeOpacity={0.28} strokeDasharray="3 5" />
            )}
            <Line
              type="monotone"
              dataKey="predicted"
              name="Predicted"
              stroke="hsl(var(--chart-1))"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="actual"
              name="Checked in"
              stroke="none"
              connectNulls={false}
              dot={{ r: 5, fill: "#0D9488", stroke: "#FFFFFF", strokeWidth: 2 }}
              activeDot={{ r: 6 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
