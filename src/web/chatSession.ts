import type { ChatTurn } from "./askAi";

export const CHAT_KEY = "newq.ask.session";
export function restoreConversation(): ChatTurn[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(CHAT_KEY) ?? "[]");
    if (!Array.isArray(value) || value.length > 20) return [];
    return value.every(t => t && ["user", "assistant"].includes(t.role) && typeof t.text === "string" && t.text.length <= 32_000) ? value : [];
  } catch { return []; }
}
export function rememberConversation(turns: ChatTurn[]) {
  try {
    if (turns.length) sessionStorage.setItem(CHAT_KEY, JSON.stringify(turns.slice(-20)));
    else sessionStorage.removeItem(CHAT_KEY);
  } catch { /* Chat remains available when storage is full or disabled. */ }
}
