export async function readReply(res: Response, update: (reply: string) => void) {
  const reader = res.body?.pipeThrough(new TextDecoderStream()).getReader();
  if (!reader) throw new Error("The response was empty. Please try again.");
  let reply = "";
  let buffer = "";
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      buffer += part.value;
      let end;
      while ((end = buffer.indexOf("\n")) >= 0) {
        const event = JSON.parse(buffer.slice(0, end));
        buffer = buffer.slice(end + 1);
        if (event.done === true && reply.trim()) return reply;
        if (typeof event.text !== "string" || reply.length + event.text.length > 32_000) throw new Error("Invalid provider reply");
        reply += event.text;
        update(reply);
      }
    }
    throw new Error("Incomplete reply");
  } catch {
    throw new Error("The reply was interrupted. Please try again.");
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
