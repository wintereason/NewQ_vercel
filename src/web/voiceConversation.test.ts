import { describe, expect, it } from "vitest";
import { resolveVoiceTurn } from "./conversationContext";

describe("voice conversation", () => {
  it("uses the prior search site for a follow-up", () => {
    const first = resolveVoiceTurn("Search YouTube for piano.");
    const next = resolveVoiceTurn("Search for guitar instead.", [first], true);
    expect(next.steps?.[0]).toMatchObject({ href: "https://www.youtube.com/results?search_query=guitar" });
  });

  it("uses the previous query to switch search providers", () => {
    const first = resolveVoiceTurn("Search YouTube for piano");
    const next = resolveVoiceTurn("Search that on Google", [first]);
    expect(next.steps?.[0]).toMatchObject({ href: "https://www.google.com/search?q=piano" });
  });

  it("adds text to the previous note without changing it", () => {
    const first = resolveVoiceTurn("Write a note saying Plants need light.");
    const next = resolveVoiceTurn("Add to that note: Water matters too.", [first]);
    expect(next.steps?.[0]).toMatchObject({ type: "draft", text: "Plants need light.\n\nWater matters too." });
    expect(first.steps?.[0]).toMatchObject({ text: "Plants need light." });
  });

  it("repeats a compound task and rejects references without context", () => {
    const first = resolveVoiceTurn("Open YouTube then open Studio");
    expect(resolveVoiceTurn("Do that again", [first]).steps).toEqual(first.steps);
    expect(resolveVoiceTurn("Search for guitar instead", []).steps).toBeUndefined();
    expect(resolveVoiceTurn("Add to the note: Hello", []).steps).toBeUndefined();
  });
});
