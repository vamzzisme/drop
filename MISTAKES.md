# Mistakes log

## Gemini call had no timeout or fallback
- When: `lib/ai.ts` `generateCopy`, first real run of the Idea machine (9 Dec 2026).
- Did: called `ai.interactions.create(...)` with the SDK's defaults: no `timeout_ms`, built-in retries on, one model.
- Symptom: Generate showed "Writing…" for 88s, then `502`. Server log: `503 gemini-4-hydrogen is currently experiencing high demand` (retry-after 30). A direct call a minute later worked, so the overload comes and goes.
- Cause: the free `gemini-4-hydrogen` is often overloaded; the SDK quietly retried it with backoff.
- Rule: every Gemini call passes `{ timeout_ms, retries: { strategy: "none" } }`, falls back to `gemini-3.5-flash-lite`, and stays inside `BUDGET_MS` (55s, under the routes' `maxDuration = 60`). Errors thrown by `generateCopy` must be safe to show users.
