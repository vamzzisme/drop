import { BUSY, generateCopy, hasKey, NO_KEY } from "@/lib/ai";
import { Release, videoIdFrom } from "@/lib/schema";
import { allow, saveRelease } from "@/lib/store";
import { videoInfo } from "@/lib/youtube";

export const maxDuration = 60;

// Makes a release page. With copy from the Idea machine it saves that; with only a YouTube link it looks
// the video up and has Gemini write the copy (sharing the Idea machine's 10-per-hour AI limit).
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (!(await allow(`rel:${ip}`, 20, 3600))) return Response.json({ error: "Too many pages this hour." }, { status: 429 });

  const body = await req.json().catch(() => ({}));
  const videoId = videoIdFrom(String(body.videoUrl ?? ""));
  if (!videoId) return Response.json({ error: "That doesn't look like a YouTube link." }, { status: 400 });

  if (!body.title) {
    if (!hasKey()) return Response.json({ error: NO_KEY }, { status: 503 });
    if (!(await allow(`gen:${ip}`, 10, 3600)))
      return Response.json({ error: "That's 10 AI uses this hour. Try again later." }, { status: 429 });
    const info = await videoInfo(videoId).catch((e) => (console.warn("oEmbed failed:", (e as Error).cause ?? (e as Error).message), null));
    if (!info) return Response.json({ error: "Couldn't find that video. Is it public?" }, { status: 400 });
    const credits: { role: string; name: string }[] = Array.isArray(body.credits) ? body.credits : [];
    const context = [`Channel: ${info.channel}`, body.artist && `Artist: ${body.artist}`,
      credits.length && `Credits: ${credits.map((c) => `${c.role}: ${c.name}`).join("; ")}`].filter(Boolean).join("\n");
    try {
      const copy = await generateCopy(info.title, context);
      Object.assign(body, {
        title: info.title.slice(0, 100),
        artist: body.artist || info.channel,
        hook: copy.hook,
        about: copy.description,
        hashtags: copy.hashtags,
        credits: credits.length ? credits : copy.credits,
      });
    } catch (e) {
      console.error(e);
      const msg = (e as Error).message;
      return Response.json({ error: msg === BUSY || msg.startsWith("The AI") ? msg : "Writing the copy failed. Try again." }, { status: 502 });
    }
  }

  const release = Release.safeParse({ ...body, id: videoId, videoId, source: "manual", createdAt: Date.now() });
  if (!release.success)
    return Response.json({ error: release.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, { status: 400 });

  await saveRelease(release.data);
  return Response.json({ id: videoId });
}
