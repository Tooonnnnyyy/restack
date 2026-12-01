import { describe, expect, it } from "vitest";
import { needsCrisisSupport } from "./safety";
import { createKeywordIndex } from "./keyword";
import { SELF_CARE_LIBRARY, searchText } from "@/features/breathe/library";

describe("crisis guardrail", () => {
  it.each(["I want to kill myself", "thinking about suicide", "I don't want to live anymore", "我不想活了", "j'ai envie de mourir"])("flags %s", (t) =>
    expect(needsCrisisSupport(t)).toBe(true),
  );
  it.each(["this exam is killing me", "I'm dead tired", "deadline tomorrow"])("does not flag %s", (t) => expect(needsCrisisSupport(t)).toBe(false));
});

describe("keyword tier", () => {
  const search = createKeywordIndex(SELF_CARE_LIBRARY, searchText);
  it("finds sleep help", () => expect(search("can't sleep insomnia")[0].doc.category).toBe("sleep"));
  it("finds ADHD starting help", () => expect(["focus", "support"]).toContain(search("adhd procrastination")[0].doc.category));
  it("every resource has a source link", () => SELF_CARE_LIBRARY.forEach((r) => expect(r.source.url).toMatch(/^https:\/\//)));
});
