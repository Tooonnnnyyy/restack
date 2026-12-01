/**
 * [INPUT]: depends on File/Blob slicing, DecompressionStream("deflate-raw"), TextDecoderStream
 * [OUTPUT]: provides readAppleHealthExport(file, { days, onProgress }) -> NewSample[] and parseHealthDate()
 * [POS]: Apple Health / Apple Watch importer of web/src/features/health. Accepts the iPhone "Export All Health Data"
 *        export.zip (or the export.xml inside it). Streams the file without loading it into memory, keeps the last
 *        `days`, and aggregates to the grain PULSE uses: hourly heart rate, daily steps/energy/HRV/resting HR,
 *        nightly sleep. Runs fully in the browser; the file never leaves the device.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { HealthMetric } from "@/data/types";

export interface NewSample {
  metric: HealthMetric;
  value: number;
  unit: string;
  start_at: string;
  end_at: string | null;
  source: string;
  device: string | null;
}

/* ------------------------------------------------------------------ zip --- */
async function bytes(blob: Blob, start: number, end: number) {
  return new DataView(await blob.slice(start, end).arrayBuffer());
}

/** Finds export.xml inside the zip and returns a decompressed text stream. Supports zip64 sizes. */
async function exportXmlStream(file: File): Promise<{ stream: ReadableStream<string>; size: number }> {
  const tailSize = Math.min(file.size, 66_000);
  const tail = await bytes(file, file.size - tailSize, file.size);
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i -= 1) if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("This does not look like a zip file.");
  let cdOffset = tail.getUint32(eocd + 16, true);
  let cdSize = tail.getUint32(eocd + 12, true);
  if (cdOffset === 0xffffffff) {
    const locator = eocd - 20;
    const zip64Offset = Number(tail.getBigUint64(locator + 8, true));
    const z = await bytes(file, zip64Offset, zip64Offset + 56);
    cdSize = Number(z.getBigUint64(40, true));
    cdOffset = Number(z.getBigUint64(48, true));
  }
  const cd = await bytes(file, cdOffset, cdOffset + cdSize);
  const decoder = new TextDecoder();
  for (let p = 0; p + 46 <= cd.byteLength && cd.getUint32(p, true) === 0x02014b50; ) {
    const method = cd.getUint16(p + 10, true);
    let compressed = cd.getUint32(p + 20, true);
    let uncompressed = cd.getUint32(p + 24, true);
    const nameLength = cd.getUint16(p + 28, true);
    const extraLength = cd.getUint16(p + 30, true);
    const commentLength = cd.getUint16(p + 32, true);
    let localOffset = cd.getUint32(p + 42, true);
    const name = decoder.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLength));
    let e = p + 46 + nameLength;
    const extraEnd = e + extraLength;
    while (e + 4 <= extraEnd) {
      const id = cd.getUint16(e, true);
      const len = cd.getUint16(e + 2, true);
      if (id === 0x0001) {
        let q = e + 4;
        if (uncompressed === 0xffffffff) { uncompressed = Number(cd.getBigUint64(q, true)); q += 8; }
        if (compressed === 0xffffffff) { compressed = Number(cd.getBigUint64(q, true)); q += 8; }
        if (localOffset === 0xffffffff) localOffset = Number(cd.getBigUint64(q, true));
      }
      e += 4 + len;
    }
    if (/(^|\/)export\.xml$/.test(name)) {
      const local = await bytes(file, localOffset, localOffset + 30);
      const dataStart = localOffset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
      const raw = file.slice(dataStart, dataStart + compressed).stream();
      const plain = method === 8 ? raw.pipeThrough(new DecompressionStream("deflate-raw")) : raw;
      return { stream: plain.pipeThrough(new TextDecoderStream()), size: uncompressed };
    }
    p = extraEnd + commentLength;
  }
  throw new Error("No export.xml found. Use Health › profile › Export All Health Data on the iPhone.");
}

/* ------------------------------------------------------------------ xml --- */
/** "2026-11-30 07:12:33 -0500" -> Date */
export function parseHealthDate(value: string) {
  const m = value.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-])(\d{2})(\d{2})$/);
  return new Date(m ? `${m[1]}T${m[2]}${m[3]}${m[4]}:${m[5]}` : value);
}

const QUANTITY: Record<string, { metric: HealthMetric; unit: string; mode: "hourly-avg" | "daily-avg" | "daily-sum" }> = {
  HKQuantityTypeIdentifierHeartRate: { metric: "heart_rate", unit: "bpm", mode: "hourly-avg" },
  HKQuantityTypeIdentifierRestingHeartRate: { metric: "resting_heart_rate", unit: "bpm", mode: "daily-avg" },
  HKQuantityTypeIdentifierHeartRateVariabilitySDNN: { metric: "hrv_sdnn", unit: "ms", mode: "daily-avg" },
  HKQuantityTypeIdentifierStepCount: { metric: "steps", unit: "count", mode: "daily-sum" },
  HKQuantityTypeIdentifierActiveEnergyBurned: { metric: "active_energy", unit: "kcal", mode: "daily-sum" },
  HKQuantityTypeIdentifierRespiratoryRate: { metric: "respiratory_rate", unit: "breaths/min", mode: "daily-avg" },
};

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export async function readAppleHealthExport(
  file: File,
  { days = 60, onProgress }: { days?: number; onProgress?: (fraction: number) => void } = {},
): Promise<NewSample[]> {
  const isZip = /\.zip$/i.test(file.name) || file.type.includes("zip");
  const { stream, size } = isZip ? await exportXmlStream(file) : { stream: file.stream().pipeThrough(new TextDecoderStream()), size: file.size };
  const since = Date.now() - days * 864e5;
  const buckets = new Map<string, { metric: HealthMetric; unit: string; mode: string; sum: number; n: number; at: Date; source: string }>();
  const sleep = new Map<string, { minutes: number; end: Date }>(); // key: wakeDay|source

  const reader = stream.getReader();
  let carry = "";
  let read = 0;
  const RECORD = /<Record\s[^>]*?>/g;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    read += value.length;
    onProgress?.(Math.min(0.99, read / Math.max(1, size)));
    const text = carry + value;
    const lastClose = text.lastIndexOf(">");
    const usable = text.slice(0, lastClose + 1);
    carry = text.slice(lastClose + 1);
    for (const match of usable.matchAll(RECORD)) {
      const tag = match[0];
      const type = attr(tag, "type");
      if (!type) continue;
      const start = parseHealthDate(attr(tag, "startDate") ?? "");
      if (!(start.getTime() >= since)) continue;
      const source = attr(tag, "sourceName") ?? "Apple Health";
      if (type === "HKCategoryTypeIdentifierSleepAnalysis") {
        if (!/Asleep/.test(attr(tag, "value") ?? "")) continue;
        const end = parseHealthDate(attr(tag, "endDate") ?? "");
        const key = `${localDay(end)}|${source}`;
        const night = sleep.get(key) ?? { minutes: 0, end };
        night.minutes += (end.getTime() - start.getTime()) / 6e4;
        if (end > night.end) night.end = end;
        sleep.set(key, night);
        continue;
      }
      const spec = QUANTITY[type];
      if (!spec) continue;
      const value = Number(attr(tag, "value"));
      if (!Number.isFinite(value)) continue;
      const at = new Date(start);
      if (spec.mode === "hourly-avg") at.setMinutes(0, 0, 0);
      else at.setHours(0, 0, 0, 0);
      const key = `${spec.metric}|${at.toISOString()}`;
      const bucket = buckets.get(key) ?? { ...spec, sum: 0, n: 0, at, source: "apple_health" };
      bucket.sum += value;
      bucket.n += 1;
      buckets.set(key, bucket);
    }
  }
  onProgress?.(1);

  const samples: NewSample[] = [...buckets.values()].map((b) => ({
    metric: b.metric,
    value: Math.round((b.mode === "daily-sum" ? b.sum : b.sum / b.n) * 10) / 10,
    unit: b.unit,
    start_at: b.at.toISOString(),
    end_at: null,
    source: "apple_health",
    device: null,
  }));
  // One night per wake day: the source that recorded the most sleep (avoids iPhone + Watch double counting).
  const nights = new Map<string, { minutes: number; end: Date }>();
  for (const [key, night] of sleep) {
    const day = key.split("|")[0];
    if (!nights.has(day) || nights.get(day)!.minutes < night.minutes) nights.set(day, night);
  }
  for (const night of nights.values()) {
    samples.push({ metric: "sleep_minutes", value: Math.round(night.minutes), unit: "min", start_at: night.end.toISOString(), end_at: null, source: "apple_health", device: null });
  }
  return samples;
}
