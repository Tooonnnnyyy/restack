/**
 * [INPUT]: depends on the Chrome built-in Prompt API (global LanguageModel, Gemini Nano) when the browser provides it
 * [OUTPUT]: provides nanoAvailability() and nanoReply(system, user) — generative text that never leaves the device
 * [POS]: optional generative tier of web/src/features/ai. Chrome 148+ desktop ships the model; elsewhere callers fall back
 *        to retrieval + templates. PULSE never sends wellbeing text to a cloud model by default.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
type Availability = "available" | "downloadable" | "downloading" | "unavailable";

interface PromptSession {
  prompt(input: string): Promise<string>;
  destroy(): void;
}

interface LanguageModelApi {
  availability(): Promise<Availability>;
  create(options: { initialPrompts?: { role: "system" | "user" | "assistant"; content: string }[] }): Promise<PromptSession>;
}

const api = () => (globalThis as unknown as { LanguageModel?: LanguageModelApi }).LanguageModel;

export async function nanoAvailability(): Promise<Availability> {
  try {
    return (await api()?.availability()) ?? "unavailable";
  } catch {
    return "unavailable";
  }
}

/** Returns null when the on-device model is not ready, so the caller uses its template reply. */
export async function nanoReply(system: string, user: string): Promise<string | null> {
  const lm = api();
  if (!lm || (await nanoAvailability()) !== "available") return null;
  const session = await lm.create({ initialPrompts: [{ role: "system", content: system }] });
  try {
    return (await session.prompt(user)).trim() || null;
  } finally {
    session.destroy();
  }
}
