/**
 * [INPUT]: depends on ./embedder.worker (Web Worker), ./keyword, the self-care library, React useSyncExternalStore
 * [OUTPUT]: provides loadLocalModel(), embedTexts(), searchSelfCare(query, k), useLocalModel() and LOCAL_MODEL info
 * [POS]: public API of web/src/features/ai — the "model that ships with the app".
 *        Tier 0: BM25 keyword search, instant. Tier 1: all-MiniLM-L6-v2 (q8, about 23 MB, served from /models and cached
 *        by the browser) for semantic search and intent matching. Library vectors are computed once on the device and
 *        cached in localStorage under the model id + content hash.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useSyncExternalStore } from "react";
import { createKeywordIndex } from "./keyword";
import { SELF_CARE_LIBRARY, searchText, type SelfCareResource } from "@/features/breathe/library";

export const LOCAL_MODEL = { id: "Xenova/all-MiniLM-L6-v2", label: "MiniLM-L6 (q8)", sizeMb: 23, dimensions: 384 };

type Status = "idle" | "loading" | "ready" | "unavailable";
interface ModelState {
  status: Status;
  progress: number;
  error: string | null;
}

/* ----------------------------------------------------------------- store --- */
let state: ModelState = { status: "idle", progress: 0, error: null };
const listeners = new Set<() => void>();
const setState = (patch: Partial<ModelState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export function useLocalModel() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/* ---------------------------------------------------------------- worker --- */
let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (v: number[][]) => void; reject: (e: Error) => void }>();

/** Starts the worker and downloads the model once (the browser caches it). Safe to call many times. */
export function loadLocalModel(): Promise<void> {
  if (ready) return ready;
  if (typeof Worker === "undefined") {
    setState({ status: "unavailable", error: "This browser cannot run background workers." });
    return (ready = Promise.reject(new Error("no workers")));
  }
  setState({ status: "loading", progress: 0, error: null });
  ready = new Promise<void>((resolve, reject) => {
    worker = new Worker(new URL("./embedder.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent) => {
      const m = event.data as
        | { type: "ready" }
        | { type: "progress"; progress: number }
        | { type: "vectors"; id: number; vectors: number[][] }
        | { type: "error"; id?: number; message: string };
      if (m.type === "progress") setState({ progress: Math.round(m.progress) });
      else if (m.type === "ready") {
        setState({ status: "ready", progress: 100 });
        resolve();
      } else if (m.type === "vectors") {
        pending.get(m.id)?.resolve(m.vectors);
        pending.delete(m.id);
      } else if (m.type === "error") {
        if (m.id !== undefined) {
          pending.get(m.id)?.reject(new Error(m.message));
          pending.delete(m.id);
        } else {
          setState({ status: "unavailable", error: m.message });
          reject(new Error(m.message));
        }
      }
    };
    worker.postMessage({ type: "init", base: new URL(import.meta.env.BASE_URL, window.location.origin).href, modelId: LOCAL_MODEL.id });
  });
  ready.catch(() => undefined);
  return ready;
}

export const isLocalModelReady = () => state.status === "ready";

export async function embedTexts(texts: string[]): Promise<number[][]> {
  await loadLocalModel();
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    worker!.postMessage({ type: "embed", id, texts });
  });
}

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

/* --------------------------------------------------------------- library --- */
const keywordSearch = createKeywordIndex(SELF_CARE_LIBRARY, searchText);

function contentHash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

let libraryVectors: Promise<number[][]> | null = null;
function vectorsForLibrary() {
  if (libraryVectors) return libraryVectors;
  const texts = SELF_CARE_LIBRARY.map(searchText);
  const key = `pulse:vectors:${LOCAL_MODEL.id}:${contentHash(texts.join("\n"))}`;
  libraryVectors = (async () => {
    try {
      const cached = localStorage.getItem(key);
      if (cached) return JSON.parse(cached) as number[][];
    } catch {
      /* storage unavailable: recompute */
    }
    const vectors = await embedTexts(texts);
    const rounded = vectors.map((v) => v.map((x) => Math.round(x * 1e4) / 1e4));
    try {
      localStorage.setItem(key, JSON.stringify(rounded));
    } catch {
      /* quota: keep in memory only */
    }
    return rounded;
  })();
  libraryVectors.catch(() => (libraryVectors = null));
  return libraryVectors;
}

export interface CareMatch {
  resource: SelfCareResource;
  score: number;
  via: "model" | "keyword";
}

/** Semantic + keyword search over the self-care library. Uses the model when it is ready, never waits for a download. */
export async function searchSelfCare(query: string, k = 5): Promise<CareMatch[]> {
  const q = query.trim();
  if (!q) return [];
  const keyword = keywordSearch(q);
  const maxKeyword = keyword[0]?.score ?? 1;
  if (state.status !== "ready") {
    return keyword.slice(0, k).map((r) => ({ resource: r.doc, score: r.score / maxKeyword, via: "keyword" as const }));
  }
  const [[queryVector], vectors] = await Promise.all([embedTexts([q]), vectorsForLibrary()]);
  const keywordById = new Map(keyword.map((r) => [r.doc.id, r.score / maxKeyword]));
  return SELF_CARE_LIBRARY.map((resource, i) => ({
    resource,
    score: 0.8 * dot(queryVector, vectors[i]) + 0.2 * (keywordById.get(resource.id) ?? 0),
    via: "model" as const,
  }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
