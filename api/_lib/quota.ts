import { createHmac } from "node:crypto";
import { createRateLimiter } from "./chat.js";

const local = createRateLimiter(20, 60_000);
const script = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('PEXPIRE',KEYS[1],60000) end; return {n,redis.call('PTTL',KEYS[1])}";

export async function checkQuota(client: string) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url && !token) return local(client);
  if (!url || !token || new URL(url).protocol !== "https:") throw new Error("Quota unavailable");
  const key = "newq:chat:" + createHmac("sha256", token).update(client).digest("hex");
  const res = await fetch(url, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(2000),
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify(["EVAL", script, "1", key]),
  });
  if (!res.ok) throw new Error("Quota unavailable");
  const { result } = await res.json();
  if (!Array.isArray(result) || result.length !== 2 || !result.every(Number.isSafeInteger) || result[0] < 1 || result[1] < 0) throw new Error("Quota unavailable");
  return { ok: result[0] <= 20, retryAfter: Math.max(1, Math.ceil(result[1] / 1000)) };
}
