import { BUSY, hasKey, NO_KEY } from "@/lib/ai";
import { runCheck } from "@/lib/bot";
import { allow } from "@/lib/store";

export const maxDuration = 60;

// Public "Check for new uploads now": the button, and the Upstash QStash schedule every 15 minutes.
// Same check as /api/check, so nothing is posted twice; needs no secret because a run is harmless
// (one at a time, posts only unseen videos). Once per 2 minutes for everyone, so the open link can't
// use up the free AI quota. A QStash call that lands in that window gets 429 and QStash retries it.
export async function POST(req: Request) {
  if (!hasKey()) return Response.json({ error: NO_KEY }, { status: 503 });
  if (!(await allow("check-now", 1, 120)))
    return Response.json({ error: "Someone checked in the last 2 minutes. Try again shortly." }, { status: 429 });
  try {
    // QStash signs every delivery. The header only picks the label shown on the home page, so a faked one is harmless.
    const by = req.headers.has("upstash-signature") || req.headers.has("upstash-schedule-id") ? "timer" : "button";
    return Response.json(await runCheck(new URL(req.url).origin, by));
  } catch (e) {
    console.error(e);
    const busy = (e as Error).message === BUSY;
    return Response.json({ error: busy ? BUSY : "The bot run failed. Check the server logs." }, { status: busy ? 503 : 500 });
  }
}
