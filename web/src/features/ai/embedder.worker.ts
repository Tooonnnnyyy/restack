/**
 * [INPUT]: depends on @huggingface/transformers (feature-extraction pipeline, ONNX Runtime Web)
 * [OUTPUT]: a Web Worker that loads the bundled sentence-embedding model once and answers { embed } requests
 * [POS]: compute side of web/src/features/ai. Runs off the main thread so typing never stutters; model files and the
 *        ONNX Runtime wasm are served from the app itself (public/models, public/ort) — nothing is fetched from a CDN.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { env, pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

type Inbound = { type: "init"; base: string; modelId: string } | { type: "embed"; id: number; texts: string[] };

let extractor: FeatureExtractionPipeline | null = null;

async function init(base: string, modelId: string) {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  // v4 checks local files only when localModelPath is a path, not a full URL.
  env.localModelPath = `${new URL(base).pathname}models/`;
  if (env.backends.onnx.wasm) env.backends.onnx.wasm.wasmPaths = `${base}ort/`;
  const hasWebGpu = typeof navigator !== "undefined" && "gpu" in navigator;
  const load = (device: "webgpu" | "wasm") =>
    pipeline("feature-extraction", modelId, {
      dtype: "q8",
      device,
      progress_callback: (p: { status: string; progress?: number }) => {
        if (p.status === "progress" && typeof p.progress === "number") self.postMessage({ type: "progress", progress: p.progress });
      },
    }) as Promise<FeatureExtractionPipeline>;
  try {
    extractor = hasWebGpu ? await load("webgpu") : await load("wasm");
  } catch {
    extractor = await load("wasm");
  }
  self.postMessage({ type: "ready" });
}

self.onmessage = async (event: MessageEvent<Inbound>) => {
  const message = event.data;
  try {
    if (message.type === "init") {
      await init(message.base, message.modelId);
      return;
    }
    if (!extractor) throw new Error("model not loaded");
    const output = await extractor(message.texts, { pooling: "mean", normalize: true });
    self.postMessage({ type: "vectors", id: message.id, vectors: output.tolist() as number[][] });
  } catch (error) {
    self.postMessage({
      type: "error",
      id: message.type === "embed" ? message.id : undefined,
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
