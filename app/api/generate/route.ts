import { z } from "zod";
import { generateCopy, hasKey, NO_KEY } from "@/lib/ai";
import { allow } from "@/lib/store";

export const maxDuration = 60;

const Body = z.object({ topic: z.string().trim().min(2).max(200), context: z.string().max(2000).default("") });

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Give a topic of 2 to 200 characters." }, { status: 400 });

  if (!hasKey()) return Response.json({ error: NO_KEY }, { status: 503 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (!(await allow(`gen:${ip}`, 10, 3600)))
    return Response.json({ error: "That's 10 generations this hour. Try again later." }, { status: 429 });

  try {
    return Response.json(await generateCopy(body.data.topic, body.data.context));
  } catch (e) {
    console.error(e);
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
