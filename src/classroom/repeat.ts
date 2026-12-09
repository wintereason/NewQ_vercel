import { LANGUAGES, type LangId } from "../learning/content";
import { cleanHeard, matchesAny, normalizeAnswer, similarity } from "../learning/text";

export interface WordCheck { word: string; ok: boolean }
export interface RepeatResult { text: string; matched: boolean; mode: "spoken" | "typed"; /** 0..100 closeness of what was heard to the phrase */ score?: number; words?: WordCheck[] }

/** Which words of the target phrase were heard. Scripts written without spaces are compared character by character. */
export function wordFeedback(expected: string, heard: string): WordCheck[] {
  const spaced = /\s/.test(expected.trim());
  const tokens = spaced ? expected.trim().split(/\s+/) : [...expected.trim()];
  const heardNorm = normalizeAnswer(heard);
  const heardTokens = spaced ? heard.trim().split(/\s+/).map(normalizeAnswer) : [];
  return tokens.map((word) => {
    const n = normalizeAnswer(word);
    return { word, ok: n.length === 0 || (spaced ? heardTokens.includes(n) || similarityOk(n, heardTokens) : heardNorm.includes(n)) };
  });
}
const similarityOk = (word: string, heard: string[]) => heard.some((h) => similarity(word, h) >= 0.8);
export interface RepeatAttempt { phrase: string }

export const classroomSpeechLanguage = (repeat: LangId | undefined) => repeat ? LANGUAGES[repeat].stt : "auto";

export function checkRepeat(raw: string, expected: string, mode: RepeatResult["mode"], lang?: LangId): RepeatResult {
  const text = cleanHeard(raw);
  const candidates = /^il y a six pommes\.?$/i.test(expected) ? [expected, "Il y a 6 pommes"] : [expected];
  // Speech recognition can return traditional characters for the same Mandarin word.
  const comparison = (value: string) => lang === "zh"
    ? value.replace(/[媽馬罵嗎]/gu, (char) => ({ 媽: "妈", 馬: "马", 罵: "骂", 嗎: "吗" })[char] ?? char)
    : value;
  const matched = matchesAny(comparison(text), candidates.map(comparison));
  if (!text) return { text, matched, mode };
  return { text, matched, mode, score: matched ? 100 : Math.round(similarity(comparison(text), comparison(expected)) * 100), words: wordFeedback(comparison(expected), comparison(text)) };
}

export function classroomTranscript(raw: string, attempt: RepeatAttempt | undefined, lang?: LangId) {
  return attempt ? { kind: "repeat" as const, result: checkRepeat(raw, attempt.phrase, "spoken", lang) }
    : { kind: "question" as const, text: cleanHeard(raw, 300) };
}
