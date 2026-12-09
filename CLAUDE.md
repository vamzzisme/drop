# Notes for AI coding agents

@AGENTS.md

- Next.js 16: read `node_modules/next/dist/docs/` before using a Next API. Pages that read the store call `await connection()` from `next/server` so they render per request. Cache Components is off.
- AI output is untrusted. Every Gemini answer goes through `Copy` in `lib/schema.ts`; change the limits there, not in the prompt only. `npm test` must pass.
- Gemini's JSON Schema support ignores `minLength`/`maxLength` (the SDK types say so). `minItems`/`maxItems` are enforced.
- Public routes stay rate-limited (`allow()` in `lib/store.ts`). The live link is public and the AI key is on the free tier.
- The bot marks a video as posted only after Discord accepts it, so a failed run retries next time. Keep it that way.
- No secrets in the repo: `.env*` is gitignored; `.env.example` lists the names.
