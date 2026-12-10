# Mistakes log

## Gemini call had no timeout or fallback
- When: `lib/ai.ts` `generateCopy`, first real run of the Idea machine (9 Dec 2026).
- Did: called `ai.interactions.create(...)` with the SDK's defaults: no `timeout_ms`, built-in retries on, one model.
- Symptom: Generate showed "Writing…" for 88s, then `502`. Server log: `503 gemini-4-hydrogen is currently experiencing high demand` (retry-after 30). A direct call a minute later worked, so the overload comes and goes.
- Cause: the free `gemini-4-hydrogen` is often overloaded; the SDK quietly retried it with backoff.
- Rule: every Gemini call passes `{ timeout_ms, retries: { strategy: "none" } }`, falls back to `gemini-3.5-flash-lite`, and stays inside `BUDGET_MS` (55s, under the routes' `maxDuration = 60`). Errors thrown by `generateCopy` must be safe to show users.

## Pushed a GitHub Actions workflow with invalid YAML
- When: `.github/workflows/check.yml`, first push to GitHub (9 Dec 2026).
- Did: wrote `- run: curl ... -H "Authorization: Bearer ${{ secrets.CHECK_SECRET }}" ...` as an unquoted one-liner and pushed without parsing it.
- Symptom: `ruby -ryaml` → "mapping values are not allowed in this context"; GitHub can't load the workflow, so the bot never runs.
- Cause: `: ` inside an unquoted YAML value starts a new mapping.
- Rule: put shell commands in a `run: |` block, and parse the file before every push: `ruby -ryaml -e 'YAML.load_file(".github/workflows/check.yml")'`.

## Vercel project created as "Other", first deploy failed
- When: first deploy, 9 Dec 2026.
- Did: ran `vercel project add drop` (no code seen yet), then `vercel link --project drop`.
- Symptom: `vercel deploy --prod` → `No Output Directory named "public" found after the Build completed.`
- Cause: a project created empty gets the "Other" framework preset; linking later doesn't re-detect Next.js.
- Rule: `vercel.json` pins `"framework": "nextjs"`. For a new project, run `vercel link --yes` from the code folder so Vercel detects the framework itself.

## Assumed Upstash env var names
- When: `lib/store.ts`, after adding Upstash through the Vercel Marketplace (9 Dec 2026).
- Did: decided "Redis or memory?" with `process.env.UPSTASH_REDIS_REST_URL` only.
- Symptom: none visible, which is the danger: `vercel env ls` showed the integration set `KV_REST_API_URL` / `KV_REST_API_TOKEN`, so production would have kept using the per-instance memory store (pages 404 on other instances, bot state lost).
- Cause: the Vercel integration names the vars `KV_*`; `Redis.fromEnv()` reads both names, but my guard didn't.
- Rule: check `vercel env ls` after adding any integration, and gate on every name the library accepts.

## Assumed the GitHub Actions cron runs every 15 minutes
- When: `.github/workflows/check.yml` (`cron: "*/15 * * * *"`), 9–10 Dec 2026.
- Did: told the user the bot checks every 15 minutes, based on the cron line alone.
- Symptom: `GET api.github.com/repos/vamzzisme/drop/actions/runs?event=schedule` showed 1 scheduled run in over 6 hours.
- Cause: GitHub runs scheduled workflows best-effort; on quiet repos they are delayed or dropped.
- Rule: count real runs before claiming a schedule works. The home page now shows "Timer last checked" (`bot:last:timer` in Redis); for a reliable 15-minute cadence use an external scheduler (e.g. Upstash QStash) calling `/api/check` with the Bearer secret.

## Replay button reposted the same video to Discord
- When: `runCheck(origin, replay=true)` in `lib/bot.ts`, called by the old `/api/replay`.
- Did: made the demo button "forget" the newest upload so it could be posted again.
- Symptom: every click posted the same video to Discord again, and `bot:recent` held duplicates.
- Cause: a demo shortcut broke the bot's one rule, post each video once.
- Rule: on-demand buttons run the exact same check as the timer (`/api/check-now`); never unmark posted videos. `saveRelease` does `lrem` before `lpush` so the recent list stays unique.
