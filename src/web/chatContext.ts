import type { ChatTurn } from "./askAi";

/** Prefer passages that mention the question when the document exceeds the provider budget. */
export function selectExcerpt(document: string | undefined, question: string, budget = 30_000) {
  if (!document || document.length <= budget) return document;
  const terms = new Set(question.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu));
  const sections = [];
  const width = Math.min(1200, budget);
  for (let start = 0; start < document.length; start += width) {
    const text = document.slice(start, start + width);
    const words = new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu));
    let score = 0;
    for (const term of terms) if (words.has(term)) score++;
    sections.push({ start, score, text });
  }
  return sections.sort((a, b) => b.score - a.score || a.start - b.start)
    .slice(0, Math.max(1, Math.floor(budget / (width + 1))))
    .sort((a, b) => a.start - b.start).map(s => s.text).join("\n").slice(0, budget);
}

export function encodeRequest(history: ChatTurn[], document: string | undefined, options: object) {
  const messages = history.slice(-20).map(t => ({ role: t.role, text: t.text.slice(0, 4000) }));
  let context = selectExcerpt(document, messages.at(-1)?.text ?? "");
  const encoder = new TextEncoder();
  for (;;) {
    const json = JSON.stringify({ messages, context, ...options });
    if (encoder.encode(json).byteLength <= 96_000) return json;
    if (messages.length > 1) messages.shift();
    else if (context) context = context.slice(0, Math.floor(context.length * 0.75));
    else throw new Error("This request exceeds the size limit.");
  }
}
