# NewQ Web

**Live site: https://newq-competition.vercel.app**

NewQ is a minimalist, AI-powered study and productivity companion that runs in the browser: ask questions, study from your own documents, practise a language, draft and export content, and dictate by voice. This repository is the web version. The Windows app lives in the original [Momo repository](https://github.com/wintereason/Momo-).

## Features

| Area | What works in the browser |
|---|---|
| **Ask NewQ** | Type or speak a task. Browser tasks ("search YouTube for …, then write a note …") run locally; anything else goes to the AI with conversation history. |
| **Study Hub** | Import PDF, DOCX, PPTX, TXT, MD or CSV. Topic board turns each topic into text plus a 2D diagram (process flow, comparison, cause → effect) with previous/next and *Add to notes*. *Ask about this document*: summarize, study notes, quiz, free questions. |
| **Learn a language** | Courses, classroom conversation, speaking practice with a match percentage and per-word feedback, and a roleplay interview. Conversation uses the AI. |
| **NewQ Studio** | Live transcription and drafting. Export to Markdown, text, HTML (with images), Word (.docx), PDF and PowerPoint (.pptx), all generated in the browser. |
| **Dictation** | In-browser speech recognition (Whisper) with microphone selection. |
| **Settings** | Language & voice, character, and Privacy & data, including the AI provider choice (saved in your browser). |

Audio is transcribed in the browser and never uploaded. The speech model (about 75 MB) is downloaded once from Hugging Face on first use and cached by the browser. Text you send to the AI goes through the site's own backend to the provider you choose; API keys never reach the browser.

## Tech stack

Vite 7 · React 18 · TypeScript · `@huggingface/transformers` (Whisper) · `pdfjs-dist` · `fflate` · zod · Vitest · Playwright + axe-core. Hosted on Vercel (static front end + one serverless function).

## Getting started

Requires Node.js 24.

```bash
npm ci
npm run dev          # front end only: http://localhost:5173
npx vercel dev       # front end + /api/chat (needs AI keys, see below)
npm run build        # type-check and produce dist/
```

## Environment variables

Set these in Vercel → Project → Settings → Environment Variables (Production, and Preview if you test AI there), then redeploy. For local `vercel dev`, copy `.env.example` to `.env.local`.

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | at least one provider | Google Gemini (model `gemini-flash-lite-latest`) |
| `GROQ_API_KEY` | optional | Groq (Llama 3.1) |
| `OPENROUTER_API_KEY` | optional | OpenRouter (Llama 3.1) |

Without any key, `/api/chat` returns 503 and the app says AI is not configured; everything that doesn't need AI still works. Never commit keys: `.env*` is git-ignored.

## API

`GET /api/chat` lists configured providers: `{ "providers": ["gemini"] }`.

`POST /api/chat` takes `{ messages: [{role, text}], context?, provider?, tutor? }` (≤ 20 messages, ≤ 4000 characters each, `context` ≤ 30,000 characters). It validates input with zod, rate-limits per client (20 requests/minute, per serverless instance), times out upstream calls at 20 s, and returns safe error messages (400, 413, 422, 429, 502, 503, 504).

## Testing

```bash
npm run typecheck
npm test                    # unit tests (API validation, providers, topics, exports, pronunciation)
npm run build && npm run e2e   # browser tests: Study Hub topic board + axe accessibility on every page
```

Set `CHROME_PATH` to a Chrome/Chromium binary if Playwright's browser isn't installed.

## Project layout

```
api/            Vercel serverless function (/api/chat) and shared helpers
src/web/        Browser Ask, Study Hub, Dictation, AI client
src/study/      Study board, canvas and diagrams
src/studio/     Studio app and browser exports
src/classroom/  Language classroom and pronunciation practice
src/learning/   Courses, progress and interview logic
src/settings/   App shell and settings pages
public/         Static assets (the Whisper model is downloaded from Hugging Face at run time)
tests/          Unit and browser tests
```

## Deployment

Vercel project `prj_MdL7EWFQNEZzyNkMizur17H2fS0m`, built from the repository root on `main` (`npm run build` → `dist/`). Pushing to `main` deploys to production; other branches get preview deployments. To roll back, promote a previous deployment in the Vercel dashboard.

## Known limitations

- Rate limiting is per serverless instance, not global.
- PDF export is a plain-text PDF (Latin-1 characters); Word and PowerPoint exports are text-only; images are embedded in HTML only.
- Pronunciation feedback is an estimate from the speech recogniser's transcript, not an accent judgement.
- Unit-test coverage is partial; most UI components are covered by browser tests rather than unit tests.

## License and credits

MIT, see [LICENSE](LICENSE). Third-party assets are listed in [ASSET_PROVENANCE.md](ASSET_PROVENANCE.md).
