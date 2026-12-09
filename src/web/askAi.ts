import { encodeRequest } from "./chatContext";
import { readReply } from "./readReply";
export interface ChatTurn { role: "user" | "assistant"; text: string }

/** Send the conversation to the NewQ backend. Throws an Error with a user-readable message. */
export async function askAi(messages: ChatTurn[], signal?: AbortSignal, context?: string, tutor?: { language: string; level?: string; scenario?: string; json?: boolean }, update?: (reply: string) => void): Promise<string> {
  let res: Response;
  try {
    res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", accept: update ? "application/x-ndjson" : "application/json" },
      body: encodeRequest(messages, context, { provider: getProvider(), tutor }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new Error("Couldn't reach NewQ. Check your connection and try again.");
  }
  if (res.ok && update && res.headers.get("content-type")?.includes("application/x-ndjson")) return readReply(res, update);
  const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
  if (!res.ok || !data.reply) throw new Error(data.error ?? "Something went wrong. Please try again.");
  return data.reply;
}

export type ProviderId = "gemini" | "groq" | "openrouter";
const KEY = "newq.provider";
export function getProvider(): ProviderId | undefined {
  try { const v = localStorage.getItem(KEY); return v === "gemini" || v === "groq" || v === "openrouter" ? v : undefined; } catch { return undefined; }
}
export function setProvider(p: ProviderId | ""): void {
  try { p ? localStorage.setItem(KEY, p) : localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}
export async function availableProviders(): Promise<ProviderId[]> {
  const response = await fetch("/api/chat", { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error("Provider list unavailable");
  const { providers } = await response.json();
  if (!Array.isArray(providers)) throw new Error("Invalid provider list");
  return providers.filter((p): p is ProviderId => p === "gemini" || p === "groq" || p === "openrouter");
}
