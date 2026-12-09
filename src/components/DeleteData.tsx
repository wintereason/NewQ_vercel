import { browserStorage } from "../state/settings";
import { CHAT_KEY } from "../web/chatSession";
import { useState } from "react";
import { desktop } from "../desktop";
import { wipeAllData, type WipeResult } from "../state/wipe";

/** "Delete everything NewQ stored on this PC": two steps, so it can't be done by accident. */
export function DeleteData() {
  const [step, setStep] = useState<"idle" | "confirm" | "working" | "done">("idle");
  const [result, setResult] = useState<WipeResult | null>(null);

  const run = async () => {
    setStep("working");
    const shell = desktop;
    const r = await wipeAllData({
      kv: browserStorage,
      caches: typeof caches !== "undefined" ? { keys: () => caches.keys(), delete: (n) => caches.delete(n) } : undefined,
      desktopWipe: shell ? () => shell.wipeData() : undefined,
    });
    try { sessionStorage.removeItem(CHAT_KEY); } catch { r.failed.push("tab conversation"); r.ok = false; }
    setResult(r);
    setStep("done");
    if (r.ok) setTimeout(() => window.location.reload(), 1800); // back to a first launch
  };

  if (step === "idle") {
    return <button onClick={() => setStep("confirm")}>Delete everything NewQ stored…</button>;
  }
  if (step === "confirm") {
    return (
      <div className="notice" role="alertdialog" aria-label="Delete everything NewQ stored">
        <p>This removes your preferences, learning progress, this tab’s conversation and the cached speech model. You can use voice again after the model loads.</p>
        <div className="row">
          <button className="primary" onClick={run}>Yes, delete everything</button>
          <button onClick={() => setStep("idle")}>Keep it</button>
        </div>
      </div>
    );
  }
  if (step === "working") return <p className="hint" role="status">Deleting…</p>;
  return (
    <div role="status">
      {result?.removed.length ? <p className="hint">✓ Removed {result.removed.join(", ")}.</p> : null}
      {result && !result.ok && <p className="error" role="alert">Couldn't remove {result.failed.join(", ")}. Try again or clear this site’s data in your browser settings.</p>}
      {result?.ok && <p className="hint">Restarting NewQ…</p>}
    </div>
  );
}
