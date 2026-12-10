import { z } from "zod";

// YouTube's own limits: titles max 100 chars, description max 5000,
// and every hashtag is ignored if a description has more than 60.
// Gemini ignores maxLength in the schema, so these checks run on our side too.
export const Copy = z.object({
  titles: z.array(z.string().min(1).max(100)).length(5),
  description: z.string().min(50).max(5000),
  hashtags: z.array(z.string().regex(/^#[^\s#]+$/, "one #tag, no spaces")).min(3).max(15),
  hook: z.string().min(1).max(200),
  credits: z.array(z.object({ role: z.string(), name: z.string() })).max(20),
});
export type Copy = z.infer<typeof Copy>;

// What Gemini receives. Drop the $schema key: Gemini takes a subset of JSON Schema.
const { $schema: _drop, ...copyJsonSchema } = z.toJSONSchema(Copy);
export { copyJsonSchema };

export const Release = z.object({
  id: z.string(),
  videoId: z.string().regex(/^[\w-]{11}$/),
  title: z.string().min(1).max(100),
  artist: z.string().max(100),
  hook: z.string().max(200),
  about: z.string().max(5000),
  hashtags: z.array(z.string()).max(15),
  credits: z.array(z.object({ role: z.string(), name: z.string() })).max(20),
  // http(s) only: these render as buttons, and z.url() alone accepts javascript: and data: links.
  links: z.array(z.object({ label: z.string(), url: z.url({ protocol: /^https?$/ }) })).max(10),
  source: z.enum(["bot", "manual"]),
  createdAt: z.number(),
});
export type Release = z.infer<typeof Release>;

/** youtu.be/ID, watch?v=ID, shorts/ID, embed/ID, live/ID or a bare 11-char ID. */
export function videoIdFrom(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  return s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/)?.[1] ?? null;
}
