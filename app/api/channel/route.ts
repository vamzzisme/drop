import { CHANNELS } from "@/lib/channels";
import { allow, setChannel } from "@/lib/store";
import { resolveChannel } from "@/lib/youtube";

// Sets the channel the bot watches: a listed label by `id`, or any channel by `input` (link, @handle or UC… ID).
// 10 switches per hour per visitor. A new channel's current uploads are only recorded (lib/bot.ts), never posted.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (!(await allow(`chan:${ip}`, 10, 3600))) return Response.json({ error: "That's 10 switches this hour." }, { status: 429 });

  const channel = CHANNELS.find((c) => c.id === body.id)
    ?? (typeof body.input === "string" && body.input.length <= 200 ? await resolveChannel(body.input).catch(() => null) : null);
  if (!channel) return Response.json({ error: "Couldn't find that channel. Paste its YouTube link or @handle." }, { status: 400 });

  await setChannel(channel);
  return Response.json(channel);
}
