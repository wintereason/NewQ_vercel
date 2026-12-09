import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import route from "../api/chat";
import { readReply } from "../src/web/readReply";

const payload = { messages: [{ role: "user", text: "Explain a rainbow." }] };
let id = 0;
function post(body: string, headers: Record<string, string> = {}) {
  return route.fetch(new Request("https://newq.test/api/chat", {
    method: "POST", body, headers: { "content-type": "application/json", "x-vercel-forwarded-for": String(++id), ...headers },
  }));
}
const send = (data = payload) => post(JSON.stringify(data));
const upstream = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  vi.stubEnv("GROQ_API_KEY", "fixture");
  vi.stubEnv("OPENROUTER_API_KEY", "");
  vi.stubGlobal("fetch", upstream);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); upstream.mockReset(); });

describe("chat endpoint", () => {
  it("lists provider IDs without credential values and rejects unsupported methods", async () => {
    const url = "https://newq.test/api/chat";
    const res = await route.fetch(new Request(url));
    expect(await res.json()).toEqual({ providers: ["gemini", "groq"] });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect((await route.fetch(new Request(url, { method: "PUT" }))).status).toBe(405);
  });
  it.each([
    ["{", {}, 400], [JSON.stringify({ messages: [] }), {}, 400],
    ["{}", { origin: "https://other.test" }, 403], ["{}", { "content-type": "text/plain" }, 415],
    ["x".repeat(96_001), {}, 413], ["{}", { "content-length": "96001" }, 413],
  ] as const)("validates request case %# before upstream", async (body, headers, status) => {
    expect((await post(body, headers)).status).toBe(status);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("reports missing configuration", async () => {
    vi.stubEnv("GEMINI_API_KEY", ""); vi.stubEnv("GROQ_API_KEY", "");
    expect((await send()).status).toBe(503);
  });
  it("returns retry-after once the client window is exhausted", async () => {
    for (let i = 0; i < 20; i++) await post("{}", { "x-vercel-forwarded-for": "quota" });
    const res = await post("{}", { "x-vercel-forwarded-for": "quota" });
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
  });
  it("retries a temporary provider failure in automatic mode", async () => {
    upstream.mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: "Refraction" } }] }));
    expect(await (await send()).json()).toEqual({ reply: "Refraction" });
    expect(upstream).toHaveBeenCalledTimes(2);
  });
  it("honors pinned providers and provider refusals", async () => {
    upstream.mockRejectedValueOnce(new Error("unavailable"));
    expect((await post(JSON.stringify({ ...payload, provider: "groq" }))).status).toBe(502);
    expect(upstream).toHaveBeenCalledTimes(1);
    upstream.mockResolvedValueOnce(Response.json({ candidates: [] }));
    expect((await send()).status).toBe(422);
    expect(upstream).toHaveBeenCalledTimes(2);
  });
  it.each(["gemini", "groq"])("delivers incremental %s replies", async provider => {
    const event = (text: string) => provider === "gemini" ? { candidates: [{ content: { parts: [{ text }] } }] } : { choices: [{ delta: { content: text } }] };
    const last = provider === "gemini" ? JSON.stringify({ candidates: [{ finishReason: "STOP" }] }) : "[DONE]";
    const data = [JSON.stringify(event("Hello")), JSON.stringify(event(" there")), last].map(s => "data: " + s + "\n\n").join("");
    upstream.mockResolvedValueOnce(new Response(data, { headers: { "content-type": "text/event-stream" } }));
    const response = await post(JSON.stringify({ ...payload, provider }), { accept: "application/x-ndjson" });
    const updates: string[] = [];
    expect(await readReply(response, t => updates.push(t))).toBe("Hello there");
    expect(updates).toEqual(["Hello", "Hello there"]);
  });
  it("surfaces interrupted streams without committing a partial answer", async () => {
    upstream.mockResolvedValueOnce(new Response('data: {"choices":[{"delta":{"content":"partial"}}]}\n\n', { headers: { "content-type": "text/event-stream" } }));
    const response = await post(JSON.stringify({ ...payload, provider: "groq" }), { accept: "application/x-ndjson" });
    await expect(readReply(response, () => {})).rejects.toThrow(/interrupted/);
    expect(upstream).toHaveBeenCalledTimes(1);
  });
});
