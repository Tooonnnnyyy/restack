/**
 * [INPUT]: depends on getUserMedia (rear camera), optional torch constraint, canvas pixel reads
 * [OUTPUT]: provides measureHeartRate({ seconds, onProgress, signal }) -> { bpm, confidence } and estimateBpm(samples, fps)
 * [POS]: no-wearable heart-rate scan of web/src/features/health (Welltory-style photoplethysmography). The fingertip over
 *        the lens changes red-channel brightness with each pulse; we band-pass the signal and count peaks.
 *        Frames are analysed in memory and discarded; no image is stored or sent.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
export interface PpgResult {
  bpm: number;
  confidence: number;
}

const movingAverage = (values: number[], window: number) =>
  values.map((_, i) => {
    const from = Math.max(0, i - window + 1);
    const slice = values.slice(from, i + 1);
    return slice.reduce((s, v) => s + v, 0) / slice.length;
  });

/** Pure: red-channel means at `fps` -> beats per minute via detrend + smoothing + peak counting (40-200 bpm). */
export function estimateBpm(samples: number[], fps: number): PpgResult | null {
  if (samples.length < fps * 8) return null;
  const trend = movingAverage(samples, Math.round(fps * 1.5));
  const detrended = samples.map((v, i) => v - trend[i]);
  const smooth = movingAverage(detrended, Math.max(2, Math.round(fps / 8)));
  const minGap = Math.round((fps * 60) / 200);
  const std = Math.sqrt(smooth.reduce((s, v) => s + v * v, 0) / smooth.length) || 1;
  const peaks: number[] = [];
  for (let i = 1; i < smooth.length - 1; i += 1) {
    if (smooth[i] > smooth[i - 1] && smooth[i] >= smooth[i + 1] && smooth[i] > 0.3 * std) {
      if (!peaks.length || i - peaks[peaks.length - 1] >= minGap) peaks.push(i);
    }
  }
  if (peaks.length < 5) return null;
  const intervals = peaks.slice(1).map((p, i) => (p - peaks[i]) / fps);
  const sorted = [...intervals].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const bpm = 60 / median;
  if (bpm < 40 || bpm > 200) return null;
  const spread = intervals.reduce((s, v) => s + Math.abs(v - median), 0) / intervals.length / median;
  return { bpm: Math.round(bpm), confidence: Math.max(0, Math.min(1, 1 - spread * 3)) };
}

export async function measureHeartRate({
  seconds = 30,
  onProgress,
  signal,
}: {
  seconds?: number;
  onProgress?: (fraction: number, fingerDetected: boolean) => void;
  signal?: AbortSignal;
}): Promise<PpgResult> {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: "environment" }, width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 30 } },
    audio: false,
  });
  const track = stream.getVideoTracks()[0];
  try {
    await track.applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] });
  } catch {
    /* no torch (most laptops, iOS Safari): ambient light through the fingertip still works, less reliably */
  }
  const video = document.createElement("video");
  video.playsInline = true;
  video.muted = true;
  video.srcObject = stream;
  await video.play();
  const canvas = document.createElement("canvas");
  canvas.width = 40;
  canvas.height = 30;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const samples: number[] = [];
  const started = performance.now();
  try {
    await new Promise<void>((resolve, reject) => {
      const step = () => {
        if (signal?.aborted) return reject(new DOMException("Cancelled", "AbortError"));
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let red = 0;
        let green = 0;
        for (let i = 0; i < data.length; i += 4) {
          red += data[i];
          green += data[i + 1];
        }
        const pixels = data.length / 4;
        red /= pixels;
        green /= pixels;
        samples.push(red);
        const elapsed = (performance.now() - started) / 1000;
        onProgress?.(Math.min(1, elapsed / seconds), red > 100 && red > green * 1.6);
        if (elapsed >= seconds) resolve();
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
  const fps = samples.length / seconds;
  const result = estimateBpm(samples, fps);
  if (!result) throw new Error("Could not read a steady pulse. Cover the camera fully with a fingertip and keep still.");
  return result;
}
