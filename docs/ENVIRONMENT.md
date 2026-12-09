# Environment and release

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Google Gemini key (also accepts `Gemini_Key`) |
| `GROQ_API_KEY`, `OPENROUTER_API_KEY` | Optional extra providers |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional shared rate limiting |

Set them in Vercel → Settings → Environment Variables for **each** environment that needs AI (Production, and Preview if you test AI on previews). Variables apply to new deployments only.

Local: Node 24, `npm ci`, `npm run dev` (front end only; use `npx vercel dev` for the API).

## Checks (also run by `.github/workflows/quality.yml`)
`npm run typecheck` · `npm test` · `npm run coverage` · `npm run build` · `npm run e2e` (axe accessibility on every page, topic board, workspaces) · `npm run performance` (Lighthouse) · `npm audit --audit-level=high`.

## Rollback
Vercel → Deployments → pick the previous good deployment → Promote to Production (or `vercel rollback`). Code: `git revert` the merge commit on `main`.

## Monitoring
No third-party analytics. Use Vercel runtime logs: the API logs only provider names and HTTP status codes, never prompts, documents, or keys.
