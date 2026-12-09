import { rememberConversation, restoreConversation } from "./chatSession";
import { useEffect, useRef, useState } from "react";
import { askAi, type ChatTurn } from "./askAi";
import { ACTIVITIES, resolveAskTask, type Activity, type AskAction } from "./browserActions";
import { useVoiceCommand } from "./useVoiceCommand";
import { VoiceActionLink } from "./VoiceActionLink";


export function BrowserAsk({ open, writeNote, prepareTask, initialPrompt, clearInitialPrompt, microphoneId }: {
  open(action: Activity): void;
  writeNote(text: string): void;
  prepareTask(steps: AskAction[]): void;
  initialPrompt?: string;
  clearInitialPrompt?: () => void;
  microphoneId: string | null;
}) {
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState("");
  const [link, setLink] = useState<{ href: string; label: string }>();
  const [history, setHistory] = useState<ChatTurn[]>(restoreConversation);
  const [partial, setPartial] = useState("");
  const [thinking, setThinking] = useState(false);
  const abortRef = useRef<AbortController>();
  useEffect(() => () => abortRef.current?.abort(), []);

  async function askAssistant(text: string) {
    const next: ChatTurn[] = [...history, { role: "user", text: text.trim() }];
    setPartial("");
    setHistory(next);
    setThinking(true);
    abortRef.current?.abort();
    const controller = (abortRef.current = new AbortController());
    try {
      const reply = await askAi(next, controller.signal, undefined, undefined, reply => { if (!controller.signal.aborted) setPartial(reply); });
      if (controller.signal.aborted) return;
      const completed: ChatTurn[] = [...next, { role: "assistant" as const, text: reply }].slice(-20);
      setHistory(completed);
      rememberConversation(completed);
    } catch (e) {
      if (controller.signal.aborted) return;
      if ((e as Error).name !== "AbortError") setFeedback((e as Error).message);
      setHistory(history);
    } finally {
      if (abortRef.current === controller) setThinking(false);
    }
  }
  useEffect(() => {
    if (!initialPrompt) return;
    setInput(initialPrompt.trim());
    setLink(undefined);
    void askAssistant(initialPrompt);
    clearInitialPrompt?.();
  }, [initialPrompt, clearInitialPrompt]);

  function runCommand(text: string, spoken = false) {
    setLink(undefined);
    setFeedback("");
    const steps = resolveAskTask(text, spoken);
    if (steps && steps.length > 1) {
      prepareTask(steps);
      return;
    }
    const action = steps?.[0];
    if (action?.type === "activity") {
      open(action.id);
    } else if (action?.type === "draft") {
      writeNote(action.text);
    } else if (action?.type === "site") {
      if (spoken) {
        // Recognition finishes after user activation expires. The current tab can still navigate.
        window.location.assign(action.href);
      } else {
        window.open(action.href, "_blank", "noopener,noreferrer");
        setLink(action);
      }
    } else {
      void askAssistant(text);
    }
  }

  const voice = useVoiceCommand(microphoneId, (command) => {
    setInput(command);
    runCommand(command, true);
  });

  return (
    <>
      <header className="page-head">
        <h1>Ask NewQ</h1>
        <p className="lead">Ask anything, or give a task. Connect steps with “then” to use several NewQ tools.</p>
      </header>
      <section className="panel web-tool">
        <form className="web-tool" onSubmit={(event) => {
          event.preventDefault();
          if (!voice.busy && input.trim()) runCommand(input);
        }}>
          <label htmlFor="browser-ask">What would you like to do?</label>
          <div className="web-tool-actions">
            <input id="browser-ask" placeholder="Open Chrome and search YouTube for guitar lessons" maxLength={2048}
              value={input} onChange={(event) => { setInput(event.target.value); setLink(undefined); setFeedback(""); }}
              disabled={voice.busy || thinking} required />
            <button type="submit" className="primary" disabled={voice.busy || thinking}>{thinking ? "Thinking…" : "Ask"}</button>
            {voice.busy
              ? <button type="button" onClick={voice.cancel}>Cancel voice</button>
              : <button type="button" disabled={thinking} onClick={() => { setFeedback(""); setLink(undefined); void voice.start(); }}>Speak command</button>}
            <VoiceActionLink className="voice-action-link" />
          </div>
        </form>
        <p className="hint">Try “Search YouTube for photosynthesis, then write a note saying plants use sunlight.” Speak in English.</p>
        {history.length > 0 && (
          <div className="ask-thread" role="log" aria-live="polite" aria-label="Conversation">
            {history.map((turn, i) => <p key={i} className={`ask-turn ask-${turn.role}`}><strong>{turn.role === "user" ? "You" : "NewQ"}:</strong> {turn.text}</p>)}
            {thinking && <p className="ask-turn ask-assistant" aria-busy="true">{partial || "NewQ is thinking…"}</p>}
            <button type="button" onClick={() => { abortRef.current?.abort(); setThinking(false); setHistory([]); rememberConversation([]); }}>Clear conversation</button>
          </div>
        )}
        {(feedback || voice.message) && <p role="status">{feedback || voice.message}</p>}
        {link && <p>Tab stayed closed? <a href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a></p>}
        <div className="web-tool-actions">
          {ACTIVITIES.map(({ id, label }) => <button type="button" key={id} onClick={() => open(id)}>{label}</button>)}
        </div>
      </section>
    </>
  );
}
