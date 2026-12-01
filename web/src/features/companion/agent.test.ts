import { describe, expect, it } from "vitest";
import { classifyIntent } from "./agent";

describe("companion intents (keyword tier)", () => {
  it.each([
    ["hi", "greet"],
    ["what", "next"],
    ["what to work", "next"],
    ["what should I do now?", "next"],
    ["plan my evening", "plan"],
    ["what's due this week", "due"],
    ["I'm exhausted", "crash"],
    ["burnt out, can't do this", "crash"],
    ["how am I doing", "status"],
    ["help", "help"],
  ])("%s -> %s", async (message, intent) => expect(await classifyIntent(message)).toBe(intent));
});
