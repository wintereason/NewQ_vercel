# Measured results

Measured on branch `platform-hardening` merged with `main` (Windows, Node 24, headless Chromium).

| Check | Result |
|---|---|
| Typecheck | pass |
| Unit/integration tests | 234 passed (20 files) |
| Browser tests (`npm run e2e`) | 12 passed (axe WCAG 2 A/AA on every page; Study Hub topic board; workspaces) |
| `npm audit --audit-level=high` | 0 vulnerabilities |
| Lighthouse (home page, default settings) | performance 100 · accessibility 100 · best-practices 100 · SEO 100 |
| Statement coverage (vitest/v8) | **23.9%** (1728/7236) — below the 95% goal |

## Not yet verified
- **95% coverage**: the largest untested files are React UI components (`StudyHub.tsx`, `AskContext.tsx`, `InterviewPanel.tsx`, `WorkflowsPage.tsx`, `useStudioRecording.ts`, `Classroom.tsx`, …). The browser tests exercise some of them but are not counted in unit coverage.
- Real-microphone, denied-microphone and interrupted-stream behaviour on a deployed preview.
- Lighthouse on mobile for every page; only the home page is scanned.
- Screen-reader testing (NVDA/VoiceOver) and a full WCAG 2.2 AA review; automated axe cannot cover these.
- Shared rate limiting against a real Upstash database.
