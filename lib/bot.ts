import { generateCopy } from "./ai";
import type { Release } from "./schema";
import { getChannel, lock, markPosted, postedIds, saveRelease, setLastCheck, unlock } from "./store";
import { fetchFeed, thumb, type FeedVideo } from "./youtube";

const PER_RUN = 3; // the rest wait for the next run, so one busy hour can't time the function out

/**
 * Finds uploads the bot hasn't handled, writes copy + a release page for each, posts it to Discord.
 * A channel seen for the first time (first run, or just picked on the home page) only has its feed
 * recorded, so switching channels doesn't spam 15 old videos.
 * A video is posted once: every trigger runs this same code, one run at a time (the lock), so two
 * schedulers or a button press landing together can't both post the same new video.
 */
export async function runCheck(origin: string, by: "timer" | "button") {
  const discord = Boolean(process.env.DISCORD_WEBHOOK_URL);
  if (!(await lock("bot", 90))) return { busy: true, seeded: 0, posted: [] as string[], discord }; // 90s > maxDuration 60
  try {
    return await check(origin, by);
  } finally {
    await unlock("bot");
  }
}

async function check(origin: string, by: "timer" | "button") {
  const feed = await fetchFeed((await getChannel()).id);
  await setLastCheck(by);
  const posted = await postedIds();
  // ponytail: "new channel" = none of its 15 newest uploads seen before; a channel that uploads 15+ between
  // checks is treated as new too and skipped rather than flooded. Keep a per-channel seeded set if that matters.
  if (!feed.some((v) => posted.has(v.videoId))) {
    await markPosted(...feed.map((v) => v.videoId));
    return { busy: false, seeded: feed.length, posted: [] as string[], discord: Boolean(process.env.DISCORD_WEBHOOK_URL) };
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
  return { busy: false, seeded: 0, posted: done, discord: Boolean(process.env.DISCORD_WEBHOOK_URL) };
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
