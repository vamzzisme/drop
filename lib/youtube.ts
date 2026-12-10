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

/** Title and channel of any public video, from YouTube's keyless oEmbed endpoint. Null if it isn't found. */
export async function videoInfo(id: string): Promise<{ title: string; channel: string } | null> {
  const res = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`, {
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) return null;
  const d = await res.json();
  return { title: String(d.title ?? ""), channel: String(d.author_name ?? "") };
}
