import { runCheck } from "@/lib/bot";

export const maxDuration = 60;

// Called every 15 minutes with the shared secret: by Upstash QStash (POST) and .github/workflows/check.yml (GET).
export async function GET(req: Request) {
  const secret = process.env.CHECK_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    return Response.json(await runCheck(new URL(req.url).origin, "timer"));
  } catch (e) {
    console.error(e);
    return Response.json({ error: String(e) }, { status: 500 });
  }
}

export const POST = GET;
