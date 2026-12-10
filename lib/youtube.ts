export type FeedVideo = { videoId: string; title: string; channel: string; published: string; description: string };

const decode = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const tag = (xml: string, name: string) => decode(xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? "");

/** The channel's 15 newest uploads, newest first, from YouTube's public feed (no API key). */
export async function fetchFeed(channelId: string): Promise<FeedVideo[]> {
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`YouTube feed returned ${res.status}`);
  // ponytail: regex over a fixed, well-known feed format; swap for an XML parser if YouTube changes it.
  return (await res.text())
    .split("<entry>")
    .slice(1)
    .map((e) => ({
      videoId: tag(e, "yt:videoId"),
      title: tag(e, "title"),
      channel: tag(e, "name"),
      published: tag(e, "published"),
      description: tag(e, "media:description"),
    }))
    .filter((v) => /^[\w-]{11}$/.test(v.videoId));
}

export const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/** Any channel link, @handle or UC… ID → its ID and name, checked against its public feed. Null if not found. */
export async function resolveChannel(input: string): Promise<{ id: string; name: string } | null> {
  const s = input.trim();
  let id = s.match(/\bUC[\w-]{22}\b/)?.[0];
  if (!id) {
    const handle = s.match(/@([\w.-]{3,30})/)?.[1] ?? s.match(/^[\w.-]{3,30}$/)?.[0];
    if (!handle) return null;
    const page = await fetch(`https://www.youtube.com/@${handle}`, {
      headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "en" },
      signal: AbortSignal.timeout(8_000),
    });
    if (!page.ok) return null;
    id = (await page.text()).match(/"externalId":"(UC[\w-]{22})"/)?.[1];
    if (!id) return null;
  }
  const feed = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, { signal: AbortSignal.timeout(8_000) });
  if (!feed.ok) return null;
  return { id, name: tag(await feed.text(), "title") || id };
}
