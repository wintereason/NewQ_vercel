# Architecture

NewQ web is a static Vite + React 18 single-page app (`src/`) plus one Vercel serverless function (`api/chat.ts`).

- **Front end** — pages are in `src/settings/pages` and `src/web` (browser Ask, Study Hub, Dictation). Speech recognition runs in the browser (Whisper via `@huggingface/transformers`, model downloaded once from Hugging Face at a pinned revision and cached by the browser, so it is not stored in this repository). Documents are parsed locally (`src/web/readDocument.ts`); Study Hub topic diagrams (`src/web/studyTopics.ts`, `src/shared/studyDiagram.mjs`) and Studio exports (`src/studio/browserExport.ts`) need no server.
- **Backend** — `api/chat.ts` validates the request (`api/_lib/chat.ts`, zod), checks a rate limit (`api/_lib/quota.ts`), and calls Gemini, Groq or OpenRouter. API keys exist only as server environment variables.
- **Privacy** — audio never leaves the browser. Chat text (and, for document Q&A, up to 30,000 characters of the imported document) is sent to the chosen AI provider through `/api/chat`. Provider choice is kept in the browser's `localStorage`.
- **Rate limiting** — shared per-client limit (20 requests/minute) in Upstash Redis when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set; otherwise a per-instance in-memory limit.
