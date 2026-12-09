# API

## `GET /api/chat`
Returns `{ "providers": ["gemini", ...] }`: providers with a key configured on the server.

## `POST /api/chat`
`Content-Type: application/json`, same-origin only.

```json
{
  "messages": [{ "role": "user", "text": "..." }],
  "context": "optional document text",
  "provider": "gemini | groq | openrouter",
  "tutor": { "language": "Spanish", "level": "beginner", "scenario": "...", "json": false }
}
```

Limits: ≤20 messages, ≤4000 characters each, `context` ≤30,000 characters.

Responses: `200 { "reply": "..." }`, `400` invalid body, `403` cross-origin, `413` too large, `415` not JSON, `422` empty AI answer, `429` rate limited (`Retry-After`), `502` provider error (`upstream` status code), `503` AI not configured or quota backend unavailable, `504` provider timeout. Errors never include keys or provider response bodies.
