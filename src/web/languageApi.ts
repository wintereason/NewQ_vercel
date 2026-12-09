import type { LanguageAskAnswer, LanguageConverseAnswer } from "../desktop";
import { LANGUAGES, type LangId } from "../learning/content";
import { askAi, type ChatTurn } from "./askAi";

const nameOf = (lang: string) => LANGUAGES[lang as LangId]?.name ?? lang;
const turns = (history: readonly ChatTurn[], last?: string): ChatTurn[] => {
  const out = history.filter((t) => t.text.trim()).map((t) => ({ role: t.role, text: t.text.slice(0, 600) }));
  if (last) out.push({ role: "user", text: last });
  if (!out.length || out[out.length - 1].role !== "user") out.push({ role: "user", text: "Begin the conversation." });
  return out.slice(-12);
};

/** Web replacement for the desktop `languageAsk`: a classroom question answered by the tutor persona. */
export async function webLanguageAsk(req: { language: string; question: string; history: readonly ChatTurn[] }): Promise<LanguageAskAnswer> {
  try {
    const answer = await askAi(turns(req.history, req.question), undefined, undefined, { language: nameOf(req.language) });
    return { ok: true, answer: { answer }, source: "NewQ AI", cloud: true };
  } catch (e) {
    return { ok: false, message: (e as Error).message, retryable: true };
  }
}

/** Parse the tutor's JSON line, falling back to plain text if the model ignored the format. */
export function parseTutorReply(raw: string) {
  const json = raw.match(/\{[\s\S]*\}/)?.[0];
  try {
    const v = JSON.parse(json ?? "") as { reply?: unknown; translation?: unknown; romanization?: unknown; end?: unknown };
    if (typeof v.reply === "string" && v.reply.trim()) {
      return {
        reply: v.reply.trim(),
        ...(typeof v.translation === "string" && v.translation ? { translation: v.translation } : {}),
        ...(typeof v.romanization === "string" && v.romanization ? { romanization: v.romanization } : {}),
        ...(v.end === true ? { end: true } : {}),
      };
    }
  } catch { /* fall through */ }
  return { reply: raw.trim() };
}

/** Web replacement for the desktop `languageConverse`: one line of a roleplay. */
export async function webLanguageConverse(req: {
  language: string; level: string; scenario: { title: string; setting: string; userRole: string; aiRole: string; objectives: readonly string[] };
  history: readonly { speaker?: string; role?: string; text: string }[]; userTurns: number; minTurns: number;
}): Promise<LanguageConverseAnswer> {
  const mapped: ChatTurn[] = req.history.map((h) => ({ role: (h.speaker ?? h.role) === "user" ? "user" : "assistant", text: h.text }));
  const scenario = `${req.scenario.title} (${req.scenario.setting}). You play ${req.scenario.aiRole}; the learner plays ${req.scenario.userRole}. Goals: ${req.scenario.objectives.join("; ")}. Set "end": true once the learner has spoken ${req.minTurns}+ turns and the goals are met.`;
  try {
    const raw = await askAi(turns(mapped), undefined, undefined, { language: nameOf(req.language), level: req.level, scenario: scenario.slice(0, 800), json: true });
    return { ok: true, reply: parseTutorReply(raw), source: "NewQ AI", cloud: true };
  } catch (e) {
    return { ok: false, message: (e as Error).message, retryable: true };
  }
}
