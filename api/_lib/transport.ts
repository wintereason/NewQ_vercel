export class BodyTooLarge extends Error {}

export async function readJson(request: Request, maximum = 96_000): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > maximum) throw new BodyTooLarge();
  if (!request.body) throw new SyntaxError("Missing body");
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maximum) throw new BodyTooLarge();
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

/** Consume provider SSE frames incrementally, preserving whitespace within token deltas. */
export async function* tokens(body: ReadableStream<Uint8Array>, gemini: boolean) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let finished = false;
  let emitted = 0;
  try {
    for (;;) {
      const part = await reader.read();
      buffer += part.value ?? "";
      if (buffer.length > 256_000) throw new Error("Provider frame too large");
      let end;
      while ((end = buffer.indexOf("\n")) >= 0 || (part.done && buffer)) {
        const line = end < 0 ? buffer : buffer.slice(0, end);
        buffer = end < 0 ? "" : buffer.slice(end + 1);
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") { finished = true; break; }
        const event = JSON.parse(data);
        if (event.error) throw new Error("Provider interrupted");
        const result = gemini ? event.candidates?.[0] : event.choices?.[0];
        const reason = gemini ? result?.finishReason : result?.finish_reason;
        if (event.promptFeedback?.blockReason || (reason && !["STOP", "MAX_TOKENS", "stop", "length"].includes(reason))) {
          throw new Error("Provider declined");
        }
        const delta = gemini
          ? result?.content?.parts?.filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join("")
          : result?.delta?.content;
        if (typeof delta === "string" && delta) {
          emitted += delta.length;
          if (emitted > 32_000) throw new Error("Provider reply too large");
          yield delta;
        }
        if (reason) finished = true;
      }
      if (part.done || finished) break;
    }
    if (!finished || !emitted) throw new Error("Incomplete reply");
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function streamReply(source: AsyncGenerator<string>, abort: () => void) {
  const encoder = new TextEncoder();
  const line = (value: object) => encoder.encode(JSON.stringify(value) + "\n");
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const step = await source.next();
        controller.enqueue(line(step.done ? { done: true } : { text: step.value }));
        if (step.done) controller.close();
      } catch {
        controller.enqueue(line({ error: "The reply was interrupted. Please try again." }));
        controller.close();
      }
    },
    async cancel() { abort(); await source.return(undefined); },
  });
}
