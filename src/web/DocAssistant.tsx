import { useState, useEffect, useRef } from "react";
import { askAi, type ChatTurn } from "./askAi";

export function DocAssistant({ text }: { text: string }) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController>();
  useEffect(() => () => active.current?.abort(), []);
  async function send(question: string) {
    if (active.current) return;
    const controller = active.current = new AbortController();
    const next: ChatTurn[] = [...turns, { role: "user", text: question }];
    setTurns(next); setBusy(true); setError("");
    try { setTurns([...next, { role: "assistant", text: await askAi(next, controller.signal, text) }]); }
    catch (e) { if (controller.signal.aborted) return; setInput(question); setError((e as Error).message); setTurns(turns); }
    finally { active.current = undefined; if (!controller.signal.aborted) setBusy(false); }
  }
  return (
    <section className="web-tool" aria-label="Ask about this document">
      <h3>Ask about this document</h3><p className="hint">Asking sends your question and a document excerpt to your AI provider.</p>
      <div className="web-tool-actions">
        <button type="button" disabled={busy} onClick={() => void send("Summarize this document in a short paragraph.")}>Summarize</button>
        <button type="button" disabled={busy} onClick={() => void send("Write concise study notes as bullet points, with key terms defined.")}>Generate study notes</button>
        <button type="button" disabled={busy} onClick={() => void send("Write 5 quiz questions with answers based on this document.")}>Quiz me</button>
      </div>
      <form className="web-tool-actions" onSubmit={(e) => { e.preventDefault(); const q = input.trim(); if (q && !busy) { setInput(""); void send(q); } }}>
        <input aria-label="Question about the document" placeholder="Ask a question…" maxLength={2000} value={input} onChange={(e) => setInput(e.target.value)} disabled={busy} />
        <button type="submit" className="primary" disabled={busy || !input.trim()}>{busy ? "Thinking…" : "Ask"}</button>
      </form>
      <div className="ask-thread" role="log" aria-live="polite">
        {turns.map((t, i) => <p key={i} className={"ask-turn ask-" + t.role}><strong>{t.role === "user" ? "You" : "NewQ"}:</strong> {t.text}</p>)}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
