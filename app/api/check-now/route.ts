import { BUSY, hasKey, NO_KEY } from "@/lib/ai";
import { runCheck } from "@/lib/bot";
import { allow } from "@/lib/store";

export const maxDuration = 60;

// Public "Check for new uploads now" button: the same check the timer runs, so nothing is posted twice.
// Once per 2 minutes for everyone, so the open link can't use up the free AI quota.
export async function POST(req: Request) {
  if (!hasKey()) return Response.json({ error: NO_KEY }, { status: 503 });
  if (!(await allow("check-now", 1, 120)))
    return Response.json({ error: "Someone checked in the last 2 minutes. Try again shortly." }, { status: 429 });
  try {
    return Response.json(await runCheck(new URL(req.url).origin, "button"));
  } catch (e) {
    console.error(e);
    const busy = (e as Error).message === BUSY;
    return Response.json({ error: busy ? BUSY : "The bot run failed. Check the server logs." }, { status: busy ? 503 : 500 });
  }
}
