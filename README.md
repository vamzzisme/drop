# Drop

A small tool for an AI film and music studio: from idea to release post.

1. **Idea machine.** Type a song or film topic. Gemini writes 5 YouTube titles, a description, hashtags and a one-line hook. Every answer is checked before you see it: valid JSON, titles within YouTube's 100-character limit, a description within its 5,000-character limit, and 3–15 one-word hashtags. A bad answer is sent back once with the errors, then reported.
2. **Release page.** Paste a YouTube link and get a page at `/r/<videoId>`. Drop looks up the video's title and channel and Gemini writes the copy, or it uses the copy from step 1 if you made it there first. The page has a cover, player, credits, streaming links, and a share preview that looks right when pasted into Discord or X.
3. **Release bot.** Every 15 minutes it reads the public YouTube feed of the music label picked in the dropdown on the home page (T-Series, Sony Music India, Zee Music Company, Saregama, Aditya Music or Speed Records). A newly picked label's current uploads are recorded, not posted, so switching never floods Discord. Each new upload gets AI copy (credits pulled from the real description, never invented), its own release page, and a Discord post linking to it. Each video is posted once.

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
2. Set `GEMINI_API_KEY`, `DISCORD_WEBHOOK_URL`, `CHECK_SECRET` and optionally `YT_CHANNEL_ID`, the channel used until someone picks one on the page (defaults to T-Series).
3. Create an Upstash QStash schedule that POSTs to `<your Vercel URL>/api/check-now` every 15 minutes (cron `2,17,32,47 * * * *`). That route needs no secret: a run is harmless (one at a time, only unseen videos get posted) and rate-limited, and signed QStash calls show as the timer on the home page.
4. Optional backup: add GitHub secrets `APP_URL` and `CHECK_SECRET` (same value as on Vercel). `.github/workflows/check.yml` then also calls `/api/check`, best-effort, as GitHub delays or skips schedules on quiet repos.

The first bot run only records the videos already in the feed, so it doesn't post 15 old uploads at once. The **Check for new uploads now** button runs the same check on demand (once per 2 minutes for everyone); a video that was already posted is never posted again.

## How it's built

| Part | Choice | Why |
|---|---|---|
| App | Next.js 16 on Vercel | one repo, one deploy |
| AI | Gemini free tier via `@google/genai`, JSON Schema output: `gemini-4-hydrogen`, falling back to `gemini-3.5-flash-lite`, then `gemini-3.1-flash-lite` | free; the free models often return "503 high demand", so each call has a timeout and the next model takes over |
| Checks | Zod, same schema | Gemini ignores `maxLength`, so limits are checked on our side |
| Storage | Upstash Redis | release pages, "already posted" IDs, rate limits |
| New uploads | `youtube.com/feeds/videos.xml?channel_id=…` | public, no API key, no quota |
| Schedule | Upstash QStash, every 15 min (GitHub Actions as backup) | Vercel's free plan runs cron once a day, and GitHub's schedule ran once in 6 hours in testing; a Redis lock keeps two triggers from posting twice |
| Posting | Discord webhook | no bot account or OAuth |

The public routes are rate-limited (10 generations per IP per hour; check-now once per 2 minutes) so the open link can't use up the free AI quota.

## Files

```
app/page.tsx               home: Idea machine + bot status
app/idea-machine.tsx       step 1: topic form and results
app/release-form.tsx       step 2: the release page form (standalone, or under step 1's copy)
app/r/[id]/page.tsx        release page + share metadata
app/api/generate|release|check|check-now|channel/route.ts
lib/ai.ts                  Gemini call, check, retry once
lib/schema.ts              Zod schemas (also sent to Gemini as JSON Schema)
lib/bot.ts                 feed → copy → page → Discord
lib/channels.ts            the labels the bot can watch
lib/store.ts               Redis, or memory for local dev
lib/youtube.ts             feed reader
```

## What I'd add next

- Telegram and X posting from the same bot run.
- Title A/B ideas scored against the channel's own past titles (YouTube Data API).
- A page per artist listing all their releases.
