import { Release, videoIdFrom } from "@/lib/schema";
import { allow, getRelease, saveRelease } from "@/lib/store";

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (!(await allow(`rel:${ip}`, 20, 3600))) return Response.json({ error: "Too many pages this hour." }, { status: 429 });

  const body = await req.json().catch(() => ({}));
  const videoId = videoIdFrom(String(body.videoUrl ?? ""));
  if (!videoId) return Response.json({ error: "That doesn't look like a YouTube link." }, { status: 400 });

  // A page is never overwritten, so nobody can replace the bot's page or someone else's.
  if (await getRelease(videoId))
    return Response.json({ error: `This video already has a page: /r/${videoId}` }, { status: 409 });

  const release = Release.safeParse({ ...body, id: videoId, videoId, source: "manual", createdAt: Date.now() });
  if (!release.success)
    return Response.json({ error: release.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, { status: 400 });

  await saveRelease(release.data);
  return Response.json({ id: videoId });
}
