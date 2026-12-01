/**
 * [INPUT]: network access to huggingface.co; node_modules/onnxruntime-web
 * [OUTPUT]: web/public/models/Xenova/all-MiniLM-L6-v2/** and web/public/ort/* (both gitignored)
 * [POS]: build step of web/. Ships the on-device model and the ONNX Runtime wasm inside the app, so the browser
 *        never calls a third-party CDN at runtime. Runs before `vite build` (npm run build) and in CI.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { mkdir, writeFile, stat, copyFile, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const MODEL = "Xenova/all-MiniLM-L6-v2";
const REVISION = "main";
const FILES = ["config.json", "tokenizer.json", "tokenizer_config.json", "special_tokens_map.json", "onnx/model_quantized.onnx"];

async function exists(path) {
  try {
    return (await stat(path)).size > 0;
  } catch {
    return false;
  }
}

for (const file of FILES) {
  const target = join(root, "public/models", MODEL, file);
  if (await exists(target)) continue;
  const url = `https://huggingface.co/${MODEL}/resolve/${REVISION}/${file}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} -> ${response.status}`);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, Buffer.from(await response.arrayBuffer()));
  console.log(`model: ${file}`);
}

const ortDist = join(root, "node_modules/onnxruntime-web/dist");
const ortTarget = join(root, "public/ort");
await mkdir(ortTarget, { recursive: true });
for (const name of await readdir(ortDist)) {
  if (/^ort-wasm.*\.(wasm|mjs)$/.test(name) && !(await exists(join(ortTarget, name)))) {
    await copyFile(join(ortDist, name), join(ortTarget, name));
    console.log(`ort: ${name}`);
  }
}
console.log("on-device model ready");
