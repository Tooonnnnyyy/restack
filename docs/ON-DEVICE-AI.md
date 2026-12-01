# On-device AI in PULSE

Question from the owner: can PULSE ship a small model inside the app, the way some App Store apps bundle a few tens of
MB of model weights, so help is instant, private and works offline?

Answer: yes. PULSE now does this in the browser today, and the same pattern carries to an iPhone app.

## What exists (checked 2026-11-30)

| Technique | Size on the device | Runs where | Good for | Source |
|---|---|---|---|---|
| Transformers.js v4 + a quantized sentence-embedding model (all-MiniLM-L6-v2, q8) | about 23 MB, downloaded once, cached | Any modern browser (WebGPU, else WebAssembly), including iOS Safari 26 | Semantic search, intent matching, "find the right self-care resource" | [Transformers.js v4](https://huggingface.co/blog/transformersjs-v4), [WebGPU guide](https://huggingface.co/docs/transformers.js/guides/webgpu) |
| Chrome built-in Prompt API (Gemini Nano) | 0 MB for the app; Chrome downloads the model once | Chrome 148+ desktop (Windows, macOS, Linux, Chromebook Plus) | Short generative replies, summaries | [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api), [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Prompt_API) |
| Apple Foundation Models framework (about 3B parameters) | 0 MB for the app; part of iOS 26 | iPhone 15 Pro and newer, Apple-silicon iPad/Mac | Generative companion, structured output, tool calls into the app; free, offline | [Apple newsroom](https://www.apple.com/newsroom/2025/09/apples-foundation-models-framework-unlocks-new-intelligent-app-experiences/) |
| WebLLM / MLC (SmolLM2-360M, Qwen2.5-0.5B, Gemma 3 270M/1B) | 250 MB to 1 GB | Browsers with WebGPU | Full offline chat | not used: too heavy for a student phone on mobile data |
| Apple NaturalLanguage embeddings (NLEmbedding) | 0 MB, built into iOS | iPhone | Same retrieval as the web model in the future iOS companion | Apple docs |

## What PULSE uses, and why

Three tiers, each optional, each private:

1. **Instant tier, always on (0 MB).** BM25 keyword search over the self-care library and a rule-based crisis guardrail.
   Answers before any model loads and on every device. `web/src/features/ai/keyword.ts`, `safety.ts`.
2. **Bundled model (about 23 MB).** all-MiniLM-L6-v2 (q8) runs in a Web Worker through ONNX Runtime Web. The model files
   and the runtime wasm are served from PULSE itself (`web/public/models`, `web/public/ort`, fetched at build time by
   `web/scripts/fetch-model.mjs`), so no third-party CDN sees the request. It embeds the library once on the device
   (cached in localStorage) and then ranks resources by meaning in milliseconds: "my heart is racing before my midterm"
   finds box breathing and exam reframing without sharing a word with them. `web/src/features/ai/localModel.ts`.
3. **Generative tier where the device already has a model (0 MB).** On Chrome 148+ the Companion phrases its reply with
   Gemini Nano through the Prompt API. Elsewhere it uses templates around the retrieved resources. `web/src/features/ai/nano.ts`.

Rules that keep this safe for mental-health text:
- Nothing a student types about how they feel is sent to a cloud model by default.
- The crisis guardrail runs first, locally, on every search and message, and always shows 9-8-8, Good2Talk, Kids Help
  Phone and 911. It never blocks the student from continuing.
- Resources are general wellbeing guidance with a named source on every card; PULSE says it is not medical advice.

## Next steps
- iPhone companion (SwiftUI): HealthKit sync plus Apple Foundation Models for an offline "Mochi" companion
  (DP Breath's chatbot), NLEmbedding for the same retrieval.
- Multilingual model (French and Chinese students): multilingual-e5-small is about 118 MB; ship it as an opt-in download.
- Fine-tune Gemma 3 270M on PULSE intents (add task, log check-in, crashing) if templates feel stiff.
