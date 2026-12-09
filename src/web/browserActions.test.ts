import { describe, expect, it } from "vitest";
import { browserAction, resolveAskCommand, resolveAskTask } from "./browserActions";

describe("Ask NewQ browser actions", () => {
  it.each([
    "open Chrome and search YouTube for guitar lessons",
    "Open Chrome, and search YouTube for guitar lessons",
    "open Google Chrome then search for guitar lessons on YouTube",
    "YouTube search guitar lessons",
    "Find videos about guitar lessons",
    "Find guitar lessons on YouTube",
  ])("opens YouTube results for %s", (prompt) => {
    const url = new URL(browserAction(prompt)!.href);
    expect(url.hostname).toBe("www.youtube.com");
    expect(url.pathname).toBe("/results");
    expect(url.searchParams.get("search_query")).toBe("guitar lessons");
  });

  it("puts search terms in one query parameter", () => {
    const query = "piano & guitar # lesson";
    const url = new URL(browserAction(`open Chrome and search Google for ${query}`)!.href);
    expect(url.hostname).toBe("www.google.com");
    expect(url.pathname).toBe("/search");
    expect([...url.searchParams]).toEqual([["q", query]]);
  });

  it.each([
    ["open Chrome", "https://www.google.com/"],
    ["open Chrome and search YouTube", "https://www.youtube.com/"],
    ["open Google Maps", "https://maps.google.com/"],
    ["open github.com", "https://github.com/"],
    ["open https://example.org/example", "https://example.org/example"],
  ])("opens a recognized address for %s", (prompt, href) => {
    expect(browserAction(prompt)?.href).toBe(href);
  });

  it.each([
    "open Notepad",
    "open __proto__",
    "open javascript:alert(1)",
    "open file:///C:/Windows",
    "open https://name:pass@example.org",
    "start a draft in Studio",
  ])("keeps %s out of external navigation", (prompt) => {
    expect(browserAction(prompt)).toBeUndefined();
  });

  it("runs a spoken search without including transcription punctuation", () => {
    const action = resolveAskCommand("Open Chrome and search YouTube for guitar lessons.", true);
    expect(action).toMatchObject({
      type: "site",
      href: "https://www.youtube.com/results?search_query=guitar+lessons",
    });
  });

  it.each([
    ["Open Study Hub.", "study"],
    ["Summarize this PDF.", "study"],
    ["Start a draft in NewQ Studio.", "record"],
    ["Open Dictation.", "dictate"],
    ["Launch the Language Teacher.", "learn"],
    ["Open Notepad.", "record"],
    ["Open the file picker.", "study"],
  ])("opens the activity for %s", (command, id) => {
    expect(resolveAskCommand(command, true)).toEqual({ type: "activity", id });
  });

  it.each(["Don't open Study Hub.", "I was using Studio.", "Open Windows Settings.", "Open javascript:alert(1)."])(
    "does not execute %s",
    (command) => expect(resolveAskCommand(command, true)).toBeUndefined(),
  );

  it("plans web search and NewQ tools in order without opening an extra Google tab", () => {
    expect(resolveAskTask("Open Chrome and search YouTube for plants, then open Study Hub and then start a draft.", true)).toEqual([
      expect.objectContaining({ type: "site", href: "https://www.youtube.com/results?search_query=plants" }),
      { type: "activity", id: "study" },
      { type: "activity", id: "record" },
    ]);
  });

  it("rejects a task with an unsupported second step", () => {
    expect(resolveAskTask("Search YouTube for plants, then open Windows Settings")).toBeUndefined();
  });

  it("keeps quoted search terms within their step", () => {
    const steps = resolveAskTask('Search Google for "read then open a book", then open Study Hub');
    expect(steps).toHaveLength(2);
    expect(steps?.[0]).toMatchObject({ type: "site", href: "https://www.google.com/search?q=%22read+then+open+a+book%22" });
  });

  it("passes the spoken note text to Studio as part of a task", () => {
    expect(resolveAskTask("Search YouTube for photosynthesis then write a note saying plants use sunlight.", true)).toEqual([
      expect.objectContaining({ type: "site" }),
      { type: "draft", label: "Write the note in Studio", text: "plants use sunlight." },
    ]);
  });
});
