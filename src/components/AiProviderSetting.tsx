import { useEffect, useState } from "react";
import { availableProviders, getProvider, setProvider, type ProviderId } from "../web/askAi";

const LABELS: Record<ProviderId, string> = { gemini: "Google Gemini", groq: "Groq", openrouter: "OpenRouter" };

/** Lets the user choose which server-configured AI provider answers Ask NewQ and Study Hub. Saved in this browser only. */
export function AiProviderSetting() {
  const [providers, setProviders] = useState<ProviderId[]>();
  const [choice, setChoice] = useState<ProviderId | "">(getProvider() ?? "");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    setProviders(undefined);
    void availableProviders().then(value => { if (active) setProviders(value); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);
  return (
    <fieldset>
      <legend>AI provider</legend>
      {failed ? <p role="status">Could not check AI providers. <button type="button" onClick={() => setAttempt(n => n + 1)}>Retry</button></p> : providers === undefined ? <p role="status">Checking available providers…</p>
        : providers.length === 0 ? <p className="hint">No AI provider is configured on this site yet.</p>
        : <>
          <label htmlFor="ai-provider">Answer questions with</label>{" "}
          <select id="ai-provider" value={choice} onChange={(e) => { const v = e.target.value as ProviderId | ""; setChoice(v); setProvider(v); }}>
            <option value="">Automatic</option>
            {choice && !providers.includes(choice) && <option value={choice} disabled>{LABELS[choice]} (unavailable)</option>}
            {providers.map((p) => <option key={p} value={p}>{LABELS[p]}</option>)}
          </select>
          <p className="hint">Your choice is saved in this browser. API keys stay on the server and never reach your browser.</p>
        </>}
    </fieldset>
  );
}
