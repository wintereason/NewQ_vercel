import { checkQuota } from "./_lib/quota.js";
import {
  GEMINI_MODEL, OPENAI_COMPATIBLE, keyFor, chatRequestSchema, configuredProviders,
  extractOpenAiReply, extractReply, toGeminiBody, toOpenAiBody,
  type Provider, type ChatRequest,
} from "./_lib/chat.js";
import { BodyTooLarge, readJson, streamReply, tokens } from "./_lib/transport.js";

export const config = { runtime: "nodejs" };
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

function upstream(provider: Provider, data: ChatRequest, signal: AbortSignal, stream: boolean) {
  const key = keyFor(process.env, provider)!;
  if (provider === "gemini") {
    const model = encodeURIComponent(process.env.GEMINI_MODEL || GEMINI_MODEL);
    const method = stream ? "streamGenerateContent?alt=sse" : "generateContent";
    return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:${method}`, {
      method: "POST", signal, headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(toGeminiBody(data)),
    });
  }
  const { url, model } = OPENAI_COMPATIBLE[provider];
  return fetch(url, {
    method: "POST", signal, headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ ...toOpenAiBody(data, process.env[provider.toUpperCase() + "_MODEL"] || model), stream }),
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const available = configuredProviders(process.env);
    if (request.method === "GET") return json({ providers: available });
    if (request.method !== "POST") return json({ error: "Use POST." }, 405, { allow: "GET, POST" });
    const origin = request.headers.get("origin");
    if ((origin && origin !== new URL(request.url).origin) || request.headers.get("sec-fetch-site") === "cross-site")
      return json({ error: "Open NewQ to make this request." }, 403);
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
      return json({ error: "Send JSON." }, 415);
    if (!available.length) return json({ error: "AI is not configured on this deployment." }, 503);
    const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() || "local";
    let quota;
    try { quota = await checkQuota(ip); }
    catch { return json({ error: "Request checks are temporarily unavailable. Please retry shortly." }, 503, { "retry-after": "5" }); }
    if (!quota.ok) return json({ error: "Too many requests. Please wait a moment." }, 429, { "retry-after": String(quota.retryAfter) });
    let parsed;
    try { parsed = chatRequestSchema.safeParse(await readJson(request)); }
    catch (error) {
      return error instanceof BodyTooLarge ? json({ error: "Request too large." }, 413) : json({ error: "Body must be valid JSON." }, 400);
    }
    if (!parsed.success) return json({ error: "Invalid request." }, 400);
    const data = parsed.data;
    if (data.provider && !available.includes(data.provider)) return json({ error: "That AI provider is unavailable." }, 400);
    const stream = request.headers.get("accept") === "application/x-ndjson";
    const deadline = AbortSignal.timeout(48_000);
    let status = 502;
    for (const provider of data.provider ? [data.provider] : available) {
      if (request.signal.aborted || deadline.aborted) break;
      const started = Date.now();
      const controller = new AbortController();
      const signal = AbortSignal.any([deadline, request.signal, controller.signal, AbortSignal.timeout(18_000)]);
      try {
        const response = await upstream(provider, data, signal, stream);
        console.info(JSON.stringify({ event: "ai.upstream", provider, status: response.status, headerMs: Date.now() - started }));
        if (!response.ok) {
          void response.body?.cancel().catch(() => {});
          if (response.status === 429 || response.status === 408 || response.status >= 500) continue;
          return json({ error: "The provider could not process this request." }, 422);
        }
        if (stream && response.body && response.headers.get("content-type")?.includes("text/event-stream")) {
          return new Response(streamReply(tokens(response.body, provider === "gemini"), () => controller.abort()), {
            headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" },
          });
        }
        const result = await response.json();
        const reply = provider === "gemini" ? extractReply(result) : extractOpenAiReply(result);
        return reply ? json({ reply }) : json({ error: "The provider returned no answer." }, 422);
      } catch {
        status = signal.aborted ? 504 : 502;
        console.warn(JSON.stringify({ event: "ai.upstream.failure", provider, status, elapsedMs: Date.now() - started }));
      }
    }
    return json({ error: "AI is temporarily unavailable. Please try again." }, status);
  },
};
