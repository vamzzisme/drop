import { Redis } from "@upstash/redis";
import { CHANNELS } from "./channels";
import type { Release } from "./schema";

// Upstash Redis when its env vars are set (Vercel); an in-memory stand-in otherwise (local dev).
// ponytail: memory store is per process and resets on restart; it exists only so `npm run dev` works with no accounts.
type Mem = { kv: Map<string, unknown>; sets: Map<string, Set<string>>; lists: Map<string, string[]>; hits: Map<string, { n: number; until: number }> };
const g = globalThis as unknown as { __mem?: Mem };
const mem = (g.__mem ??= { kv: new Map(), sets: new Map(), lists: new Map(), hits: new Map() });
// Vercel's Upstash integration sets KV_REST_API_*; Redis.fromEnv() reads either name.
const redis = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL ? Redis.fromEnv() : null;

export async function saveRelease(r: Release) {
  if (redis) {
    await redis.set(`release:${r.id}`, r);
    if (r.source === "bot") {
      await redis.lrem("bot:recent", 0, r.id); // a retried post must not show twice
      await redis.lpush("bot:recent", r.id);
      await redis.ltrim("bot:recent", 0, 9);
    }
    return;
  }
  mem.kv.set(`release:${r.id}`, r);
  if (r.source === "bot") mem.lists.set("bot:recent", [r.id, ...(mem.lists.get("bot:recent") ?? []).filter((id: string) => id !== r.id)].slice(0, 10));
}

export async function getRelease(id: string): Promise<Release | null> {
  if (redis) return redis.get<Release>(`release:${id}`);
  return (mem.kv.get(`release:${id}`) as Release) ?? null;
}

export async function recentBotReleases(): Promise<Release[]> {
  const ids: string[] = redis ? await redis.lrange<string>("bot:recent", 0, 9) : (mem.lists.get("bot:recent") ?? []);
  // Set: drops repeats the old replay button left in the list.
  return (await Promise.all([...new Set(ids)].map(getRelease))).filter((r): r is Release => r !== null);
}

/** Video IDs the bot has already handled. */
export async function postedIds(): Promise<Set<string>> {
  return new Set(redis ? await redis.smembers("bot:posted") : (mem.sets.get("bot:posted") ?? []));
}

export async function markPosted(...ids: string[]) {
  if (!ids.length) return;
  if (redis) return void (await redis.sadd("bot:posted", ids[0], ...ids.slice(1)));
  const s = mem.sets.get("bot:posted") ?? new Set();
  ids.forEach((id) => s.add(id));
  mem.sets.set("bot:posted", s);
}

/** When the bot last checked the channel, per trigger, so the page can show the timer is alive. */
export async function setLastCheck(by: "timer" | "button") {
  if (redis) return void (await redis.set(`bot:last:${by}`, Date.now()));
  mem.kv.set(`bot:last:${by}`, Date.now());
}

/** Minutes since the last check per trigger, or null if none is recorded. */
export async function minutesSinceChecks() {
  const get = async (by: string) => {
    const t = (redis ? await redis.get<number>(`bot:last:${by}`) : (mem.kv.get(`bot:last:${by}`) as number)) ?? null;
    return t === null ? null : Math.floor((Date.now() - t) / 60_000);
  };
  return { timer: await get("timer"), button: await get("button") };
}

/** Fixed-window rate limit. Returns true while `key` is under `limit` hits per `windowSec`. */
export async function allow(key: string, limit: number, windowSec: number): Promise<boolean> {
  if (redis) {
    const n = await redis.incr(`rl:${key}`);
    if (n === 1) await redis.expire(`rl:${key}`, windowSec);
    return n <= limit;
  }
  const now = Date.now();
  const h = mem.hits.get(key);
  if (!h || h.until < now) return mem.hits.set(key, { n: 1, until: now + windowSec * 1000 }), true;
  return ++h.n <= limit;
}

/** Takes `key` for up to `sec` seconds; false if someone else holds it. */
export async function lock(key: string, sec: number): Promise<boolean> {
  if (redis) return (await redis.set(`lock:${key}`, 1, { nx: true, ex: sec })) === "OK";
  const now = Date.now();
  if ((mem.hits.get(`lock:${key}`)?.until ?? 0) > now) return false;
  mem.hits.set(`lock:${key}`, { n: 1, until: now + sec * 1000 });
  return true;
}

export async function unlock(key: string) {
  if (redis) return void (await redis.del(`lock:${key}`));
  mem.hits.delete(`lock:${key}`);
}

/** The channel the bot watches, picked on the home page. Falls back to YT_CHANNEL_ID, then T-Series. */
export type Channel = { id: string; name: string };
export async function getChannel(): Promise<Channel> {
  // An object since custom channels were added; older picks were stored as a bare ID.
  const v = redis ? await redis.get<Channel | string>("bot:channel") : (mem.kv.get("bot:channel") as Channel | undefined);
  const id = (typeof v === "string" ? v : v?.id) || process.env.YT_CHANNEL_ID || CHANNELS[0].id;
  return { id, name: (typeof v === "object" && v?.name) || CHANNELS.find((c) => c.id === id)?.name || "YouTube channel" };
}

export async function setChannel(c: Channel) {
  if (redis) return void (await redis.set("bot:channel", c));
  mem.kv.set("bot:channel", c);
}
