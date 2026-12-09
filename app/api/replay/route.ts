import { BUSY, hasKey, NO_KEY } from "@/lib/ai";
import { runCheck } from "@/lib/bot";
import { allow } from "@/lib/store";

export const maxDuration = 60;

// Public demo button: re-runs the bot on the newest upload. Once per 2 minutes for everyone,
// so the open link can't spam Discord or use up the free AI quota.
export async function POST(req: Request) {
  if (!hasKey()) return Response.json({ error: NO_KEY }, { status: 503 });
  if (!(await allow("replay", 1, 120)))
    return Response.json({ error: "Someone just replayed it. Try again in 2 minutes." }, { status: 429 });
  try {
    return Response.json(await runCheck(new URL(req.url).origin, true));
  } catch (e) {
    console.error(e);
    const busy = (e as Error).message === BUSY;
    return Response.json({ error: busy ? BUSY : "The bot run failed. Check the server logs." }, { status: busy ? 503 : 500 });
  }
}
