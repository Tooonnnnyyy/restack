import { describe, expect, it } from "vitest";
import type { HealthSample } from "@/data/types";
import { applyBodySignal, computeReadiness } from "./readiness";
import { estimateBpm } from "./ppg";
import { parseHealthDate } from "./appleHealth";
import { parseHeartRate } from "./bluetoothHr";

const now = new Date("2026-11-30T09:00:00");
const sample = (metric: HealthSample["metric"], value: number, hoursAgo: number): HealthSample =>
  ({ id: `${metric}${hoursAgo}`, user_id: "u", created_date: "", updated_date: "", metric, value, unit: "", start_at: new Date(now.getTime() - hoursAgo * 36e5).toISOString(), end_at: null, source: "test", device: null }) as HealthSample;

describe("readiness", () => {
  it("returns null without data", () => expect(computeReadiness([], now)).toBeNull());
  it("scores a short night and high resting HR as Ease off", () => {
    const rows = [sample("sleep_minutes", 270, 2), ...[48, 72, 96, 120].map((h) => sample("resting_heart_rate", 58, h)), sample("resting_heart_rate", 66, 3)];
    const r = computeReadiness(rows, now)!;
    expect(r.label).toBe("Ease off");
    expect(applyBodySignal([{ hour: 10, predicted_energy: 7 }], r)[0].predicted_energy).toBeLessThan(7);
  });
  it("scores a full night and HRV above baseline as Push", () => {
    const rows = [sample("sleep_minutes", 500, 2), ...[48, 72, 96].map((h) => sample("hrv_sdnn", 50, h)), sample("hrv_sdnn", 70, 4)];
    expect(computeReadiness(rows, now)!.label).toBe("Push");
  });
});

describe("camera heart rate", () => {
  it("recovers 72 bpm from a synthetic pulse", () => {
    const fps = 30;
    const signal = Array.from({ length: fps * 20 }, (_, i) => 150 + 2 * Math.sin((2 * Math.PI * 1.2 * i) / fps) + i * 0.01);
    expect(Math.abs(estimateBpm(signal, fps)!.bpm - 72)).toBeLessThanOrEqual(2);
  });
  it("refuses a flat signal", () => expect(estimateBpm(Array(600).fill(120), 30)).toBeNull());
});

describe("parsers", () => {
  it("reads Apple Health dates with offsets", () => expect(parseHealthDate("2026-11-30 07:12:33 -0500").toISOString()).toBe("2026-11-30T12:12:33.000Z"));
  it("reads 8- and 16-bit Bluetooth heart rate", () => {
    expect(parseHeartRate(new DataView(new Uint8Array([0, 72]).buffer))).toBe(72);
    expect(parseHeartRate(new DataView(new Uint8Array([1, 44, 1]).buffer))).toBe(300);
  });
});
