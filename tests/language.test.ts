import { describe, expect, it } from "vitest";
import { checkRepeat, wordFeedback } from "../src/classroom/repeat";
import { parseTutorReply } from "../src/web/languageApi";

describe("pronunciation feedback", () => {
  it("scores a perfect repeat 100 with every word ok", () => {
    const r = checkRepeat("Bonjour, comment allez-vous", "Bonjour comment allez-vous", "spoken", "fr");
    expect(r.matched).toBe(true);
    expect(r.score).toBe(100);
  });
  it("marks the missed word and gives a partial score", () => {
    const r = checkRepeat("bonjour allez vous", "bonjour comment allez vous", "spoken", "fr");
    expect(r.matched).toBe(false);
    expect(r.words?.filter((w) => !w.ok).map((w) => w.word)).toEqual(["comment"]);
    expect(r.score).toBeGreaterThan(50);
    expect(r.score).toBeLessThan(100);
  });
  it("accepts accents folded and works for unspaced scripts", () => {
    expect(wordFeedback("café", "cafe")[0].ok).toBe(true);
    expect(wordFeedback("你好吗", "你好").map((w) => w.ok)).toEqual([true, true, false]);
  });
  it("returns no score for silence", () => {
    expect(checkRepeat("", "bonjour", "spoken", "fr").score).toBeUndefined();
  });
});

describe("tutor reply parsing", () => {
  it("reads JSON, including fenced JSON", () => {
    expect(parseTutorReply('```json\n{"reply":"Bonjour!","translation":"Hello!","end":true}\n```')).toEqual({ reply: "Bonjour!", translation: "Hello!", end: true });
  });
  it("falls back to plain text", () => {
    expect(parseTutorReply("Just text")).toEqual({ reply: "Just text" });
  });
});
