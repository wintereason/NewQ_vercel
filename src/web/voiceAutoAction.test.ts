import { describe, expect, it } from "vitest";
import { resolveAskTask } from "./browserActions";
import { allowVoiceNavigation, canRunVoiceTask } from "./voiceAutoAction";

describe("automatic browser voice actions", () => {
  it.each([
    "https://www.youtube.com/",
    "https://www.youtube.com/results?search_query=piano",
    "https://www.google.com/search?q=piano",
  ])("can open %s directly", (href) => expect(allowVoiceNavigation(href)).toBe(true));

  it.each([
    "http://www.youtube.com/",
    "https://www.youtube.com.evil.test/",
    "https://www.youtube.com/redirect?q=https://evil.test",
    "https://www.google.com/search?q=piano&next=https://evil.test",
    "https://localhost:3000/",
    "javascript:alert(1)",
    "not a URL",
  ])("requires review for %s", (href) => expect(allowVoiceNavigation(href)).toBe(false));

  it("runs one web destination alongside one local tool", () => {
    expect(canRunVoiceTask(resolveAskTask("Search YouTube for piano then open Studio")!)).toBe(true);
    expect(canRunVoiceTask(resolveAskTask("Open YouTube then open Google")!)).toBe(false);
    expect(canRunVoiceTask(resolveAskTask("Open Studio then open Study Hub")!)).toBe(false);
  });
});
