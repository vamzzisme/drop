import { CHANNELS } from "@/lib/channels";
import { allow, setChannel } from "@/lib/store";

// Sets the channel the bot watches. Only channels from the fixed list; 10 switches per hour per visitor.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const channel = CHANNELS.find((c) => c.id === body.id);
  if (!channel) return Response.json({ error: "Pick a channel from the list." }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (!(await allow(`chan:${ip}`, 10, 3600))) return Response.json({ error: "That's 10 switches this hour." }, { status: 429 });

  await setChannel(channel.id);
  return Response.json({ ok: true });
}
