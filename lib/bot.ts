import { generateCopy } from "./ai";
import type { Release } from "./schema";
import { markPosted, postedIds, saveRelease, unmarkPosted } from "./store";
import { fetchFeed, thumb, type FeedVideo } from "./youtube";

export const CHANNEL_ID = process.env.YT_CHANNEL_ID || "UCq-Fj5jknLsUf-MWSy4_brA"; // T-Series
const PER_RUN = 3; // the rest wait for the next run, so one busy hour can't time the function out

/**
 * Finds uploads the bot hasn't handled, writes copy + a release page for each, posts it to Discord.
 * The first run ever only records what's already in the feed, so it doesn't spam 15 old videos.
 * `replay` forgets the newest upload first, so the demo can show a "new" one on demand.
 */
export async function runCheck(origin: string, replay = false) {
  const feed = await fetchFeed(CHANNEL_ID);
  let posted = await postedIds();
  if (posted.size === 0) {
    await markPosted(...feed.map((v) => v.videoId));
    posted = new Set(feed.map((v) => v.videoId));
    if (!replay) return { seeded: feed.length, posted: [] as string[], discord: Boolean(process.env.DISCORD_WEBHOOK_URL) };
  }
  if (replay && feed[0]) {
    await unmarkPosted(feed[0].videoId);
    posted.delete(feed[0].videoId);
  }

  const fresh = feed.filter((v) => !posted.has(v.videoId)).reverse().slice(0, PER_RUN); // oldest first
  const done: string[] = [];
  for (const v of fresh) {
    const release = await buildRelease(v);
    await saveRelease(release);
    await postToDiscord(v, release, `${origin}/r/${release.id}`);
    await markPosted(v.videoId); // only after the post went out, so a failure retries next run
    done.push(v.videoId);
  }
  return { seeded: 0, posted: done, discord: Boolean(process.env.DISCORD_WEBHOOK_URL) };
}

async function buildRelease(v: FeedVideo): Promise<Release> {
  const copy = await generateCopy(v.title, `Channel: ${v.channel}\nYouTube description:\n${v.description}`);
  return {
    id: v.videoId,
    videoId: v.videoId,
    title: v.title.slice(0, 100),
    artist: v.channel,
    hook: copy.hook,
    about: copy.description,
    hashtags: copy.hashtags,
    credits: copy.credits,
    links: [{ label: "Watch on YouTube", url: `https://www.youtube.com/watch?v=${v.videoId}` }],
    source: "bot",
    createdAt: Date.now(),
  };
}

async function postToDiscord(v: FeedVideo, r: Release, pageUrl: string) {
  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (!webhook) return console.warn("DISCORD_WEBHOOK_URL not set; skipped the Discord post for", v.videoId);
  const res = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      username: "Drop",
      embeds: [
        {
          author: { name: v.channel },
          title: v.title.slice(0, 256),
          url: pageUrl,
          description: `${r.hook}\n\n${r.hashtags.slice(0, 3).join(" ")}`,
          image: { url: thumb(v.videoId) },
          color: 0xff4d2e,
          footer: { text: "New release · posted by Drop" },
          timestamp: v.published || undefined,
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Discord webhook returned ${res.status}: ${await res.text()}`);
}
