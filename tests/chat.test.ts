import { describe, expect, it } from "vitest";
import { chatRequestSchema, createRateLimiter, extractReply, toGeminiBody } from "../api/_lib/chat";

describe("chatRequestSchema", () => {
  it("accepts a conversation ending with a user turn", () => {
    expect(chatRequestSchema.safeParse({ messages: [{ role: "user", text: "hi" }] }).success).toBe(true);
  });
  it("rejects empty, oversize, bad-role and assistant-last input", () => {
    expect(chatRequestSchema.safeParse({ messages: [] }).success).toBe(false);
    expect(chatRequestSchema.safeParse({ messages: [{ role: "user", text: "x".repeat(4001) }] }).success).toBe(false);
    expect(chatRequestSchema.safeParse({ messages: [{ role: "system", text: "hi" }] }).success).toBe(false);
    expect(chatRequestSchema.safeParse({ messages: [{ role: "assistant", text: "hi" }] }).success).toBe(false);
    expect(chatRequestSchema.safeParse({ messages: [{ role: "user", text: "   " }] }).success).toBe(false);
  });
});

describe("gemini mapping", () => {
  it("maps assistant to model role", () => {
    const body = toGeminiBody({ messages: [{ role: "user", text: "a" }, { role: "assistant", text: "b" }, { role: "user", text: "c" }] });
    expect(body.contents.map((c) => c.role)).toEqual(["user", "model", "user"]);
  });
  it("extracts reply text or null", () => {
    expect(extractReply({ candidates: [{ content: { parts: [{ text: "Hello " }, { text: "there" }] } }] })).toBe("Hello there");
    expect(extractReply({ candidates: [] })).toBeNull();
    expect(extractReply(null)).toBeNull();
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and resets after the window", () => {
    let t = 0;
    const check = createRateLimiter(2, 1000, () => t);
    expect(check("a").ok).toBe(true);
    expect(check("a").ok).toBe(true);
    const blocked = check("a");
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBe(1);
    expect(check("b").ok).toBe(true);
    t = 1001;
    expect(check("a").ok).toBe(true);
  });
});

describe("document context", () => {
  it("is carried as untrusted user data", () => {
    const body = toGeminiBody({ messages: [{ role: "user", text: "q" }], context: "Mitochondria make ATP." });
    expect(body.systemInstruction.parts[0].text).not.toContain("Mitochondria");
    expect(body.contents.at(-1)?.parts[0].text).toContain("Mitochondria make ATP.");
  });
});

import { configuredProviders, extractOpenAiReply, toOpenAiBody } from "../api/_lib/chat";
describe("providers", () => {
  it("lists only providers with keys", () => {
    expect(configuredProviders({ GROQ_API_KEY: "x", GEMINI_API_KEY: "" })).toEqual(["groq"]);
  });
  it("maps to the OpenAI shape and back", () => {
    const body = toOpenAiBody({ messages: [{ role: "user", text: "hi" }], context: "doc" }, "m");
    expect(body.messages[0].role).toBe("system");
    expect(body.messages.at(-1)?.content).toContain('"document":"doc"');
    expect(extractOpenAiReply({ choices: [{ message: { content: " yo " } }] })).toBe("yo");
    expect(extractOpenAiReply({})).toBeNull();
  });
  it("rejects unknown providers", () => {
    expect(chatRequestSchema.safeParse({ provider: "evil", messages: [{ role: "user", text: "a" }] }).success).toBe(false);
  });
});

import { keyFor } from "../api/_lib/chat";
describe("key names", () => {
  it("accepts Gemini_Key as well as GEMINI_API_KEY", () => {
    expect(configuredProviders({ Gemini_Key: "k" })).toEqual(["gemini"]);
    expect(keyFor({ GEMINI_API_KEY: "a", Gemini_Key: "b" }, "gemini")).toBe("a");
  });
});
