import { Redis } from "@upstash/redis";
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
    if (r.source === "bot") await redis.lpush("bot:recent", r.id).then(() => redis.ltrim("bot:recent", 0, 9));
    return;
  }
  mem.kv.set(`release:${r.id}`, r);
  if (r.source === "bot") mem.lists.set("bot:recent", [r.id, ...(mem.lists.get("bot:recent") ?? [])].slice(0, 10));
}

export async function getRelease(id: string): Promise<Release | null> {
  if (redis) return redis.get<Release>(`release:${id}`);
  return (mem.kv.get(`release:${id}`) as Release) ?? null;
}

export async function recentBotReleases(): Promise<Release[]> {
  const ids = redis ? await redis.lrange("bot:recent", 0, 9) : (mem.lists.get("bot:recent") ?? []);
  return (await Promise.all(ids.map(getRelease))).filter((r): r is Release => r !== null);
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

export async function unmarkPosted(id: string) {
  if (redis) return void (await redis.srem("bot:posted", id));
  mem.sets.get("bot:posted")?.delete(id);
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
