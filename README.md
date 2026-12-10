# Drop

A small tool for an AI film and music studio: from idea to release post.

1. **Idea machine.** Type a song or film topic. Gemini writes 5 YouTube titles, a description, hashtags and a one-line hook. Every answer is checked before you see it: valid JSON, titles within YouTube's 100-character limit, a description within its 5,000-character limit, and 3–15 one-word hashtags. A bad answer is sent back once with the errors, then reported.
2. **Release page.** One click turns that copy plus a YouTube link into a page at `/r/<videoId>`: cover, player, credits, streaming links, and a share preview that looks right when pasted into Discord or X.
3. **Release bot.** Every 15 minutes it reads a YouTube channel's public feed. Each new upload gets AI copy (credits pulled from the real description, never invented), its own release page, and a Discord post linking to it. Each video is posted once.

**Live: https://drop-hazel-kappa.vercel.app** · Demo video: _add link_

## How it flows

Four ways in (green), every way out (red), including each failure. Click to zoom; edit it by opening [`docs/flow.excalidraw`](docs/flow.excalidraw) on [excalidraw.com](https://excalidraw.com).

[![Drop flow diagram](docs/flow.svg)](docs/flow.png)

## Run it locally

```bash
npm install
cp .env.example .env.local   # then paste a free Gemini key from https://aistudio.google.com
npm run dev                  # http://localhost:3000
npm test                     # the output checks
```

Only `GEMINI_API_KEY` is needed locally. Without Upstash, data lives in memory until the server restarts; without a Discord webhook, the bot skips the post and logs it.

## Deploy

1. Import the repo on Vercel. Add Upstash Redis from the Vercel Marketplace (it sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`; the `UPSTASH_REDIS_REST_*` names work too).
2. Set `GEMINI_API_KEY`, `DISCORD_WEBHOOK_URL`, `CHECK_SECRET` and optionally `YT_CHANNEL_ID` (defaults to T-Series).
3. In the GitHub repo, add secrets `APP_URL` (your Vercel URL) and `CHECK_SECRET` (same value). The workflow in `.github/workflows/check.yml` then calls `/api/check` every 15 minutes. GitHub runs schedules on a best-effort basis and can delay or skip them, so the home page shows when the timer last checked.

The first bot run only records the videos already in the feed, so it doesn't post 15 old uploads at once. The **Check for new uploads now** button runs the same check on demand (once per 2 minutes for everyone); a video that was already posted is never posted again.

## How it's built

| Part | Choice | Why |
|---|---|---|
| App | Next.js 16 on Vercel | one repo, one deploy |
| AI | Gemini free tier via `@google/genai`, JSON Schema output: `gemini-4-hydrogen`, falling back to `gemini-3.5-flash-lite`, then `gemini-3.1-flash-lite` | free; the free models often return "503 high demand", so each call has a timeout and the next model takes over |
| Checks | Zod, same schema | Gemini ignores `maxLength`, so limits are checked on our side |
| Storage | Upstash Redis | release pages, "already posted" IDs, rate limits |
| New uploads | `youtube.com/feeds/videos.xml?channel_id=…` | public, no API key, no quota |
| Schedule | GitHub Actions cron | Vercel's free plan only runs cron jobs once a day |
| Posting | Discord webhook | no bot account or OAuth |

The public routes are rate-limited (10 generations per IP per hour; check-now once per 2 minutes) so the open link can't use up the free AI quota.

## Files

```
app/page.tsx               home: Idea machine + bot status
app/idea-machine.tsx       the form, results and "Make it a release page"
app/r/[id]/page.tsx        release page + share metadata
app/api/generate|release|check|check-now/route.ts
lib/ai.ts                  Gemini call, check, retry once
lib/schema.ts              Zod schemas (also sent to Gemini as JSON Schema)
lib/bot.ts                 feed → copy → page → Discord
lib/store.ts               Redis, or memory for local dev
lib/youtube.ts             feed reader
```

## What I'd add next

- Telegram and X posting from the same bot run.
- Title A/B ideas scored against the channel's own past titles (YouTube Data API).
- A page per artist listing all their releases.
