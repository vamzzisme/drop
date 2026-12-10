import { GoogleGenAI } from "@google/genai";
import { Copy, copyJsonSchema } from "./schema";

// All free on the Gemini API (pricing page, Dec 2026), tried in order. The first writes best but is
// often overloaded ("503 high demand"); the others are fallbacks so the app still answers.
// Picked by testing 7 free models with this app's schema (10 Dec 2026): gemini-3.6-flash answers but
// breaks the hashtag rule every time; gemini-3.8-flash timed out; 2.5-flash-lite and 3-flash-preview
// aren't open to new keys.
const MODELS = ["gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const BUDGET_MS = 55_000; // whole call, retries included; the routes allow 60s
const PER_CALL_MS = 35_000; // a healthy JSON answer from the first model took ~21s in testing

const BRIEF = `You write YouTube launch copy for an AI film and music studio.
Return JSON with:
- titles: 5 distinct YouTube titles. Aim for under 60 characters, never over 100. Searchable words first. Vary the angle: emotional, curiosity, artist-first, keyword-first, short and punchy.
- description: 150 to 300 words. The first 2 lines are the hook (only they show before "more"). Then what it is, the credits if known, and a call to subscribe. No hashtags in the description.
- hashtags: 3 to 8 hashtags, each "#" plus one word, most relevant first (YouTube shows the first 3 above the title).
- hook: one line under 140 characters for a Discord or social post.
- credits: role and name pairs found in the context only. Never invent a name. Empty list if there are none.`;

/** Without a key the SDK falls back to Google Cloud credentials and fails with a confusing error. */
export const NO_KEY = "AI isn't set up on this server: add GEMINI_API_KEY to .env.local (free from aistudio.google.com) and restart.";
export const BUSY = "Gemini's free tier is busy right now. Try again in about 30 seconds.";
export const hasKey = () => Boolean(process.env.GEMINI_API_KEY);

/**
 * Writes launch copy and checks it against YouTube's limits.
 * Every error it throws has a message that is safe to show the user.
 */
export async function generateCopy(topic: string, context = ""): Promise<Copy> {
  if (!hasKey()) throw new Error(NO_KEY);
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }); // built per call so builds work without the key
  const deadline = Date.now() + BUDGET_MS;
  let input = `${BRIEF}\n\nTopic: ${topic}\n${context ? `Context (use only facts from it):\n${context}` : ""}`;

  // Try each model in turn until one answers in time. Our own loop instead of the SDK's retries,
  // so the whole thing fits the budget.
  async function ask(): Promise<string> {
    for (const model of MODELS) {
      const timeLeft = deadline - Date.now();
      if (timeLeft < 5_000) break;
      try {
        const r = await ai.interactions.create(
          { model, input, store: false, response_format: { type: "text", mime_type: "application/json", schema: copyJsonSchema } },
          { timeout_ms: Math.min(PER_CALL_MS, timeLeft), retries: { strategy: "none" } },
        );
        return r.output_text ?? "";
      } catch (e) {
        console.warn(`Gemini ${model} failed:`, (e as Error).message?.slice(0, 200));
      }
    }
    throw new Error(BUSY);
  }

  for (let attempt = 1; ; attempt++) {
    const text = await ask();
    let error: string;
    try {
      const parsed = Copy.safeParse(JSON.parse(text));
      if (parsed.success) return parsed.data;
      error = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    } catch {
      error = "the answer was not valid JSON";
    }
    // One retry that tells the model what broke, then give up loudly.
    if (attempt === 2 || deadline - Date.now() < 10_000) throw new Error(`The AI's answer failed our checks (${error}). Try again.`);
    input += `\n\nYour last answer failed these checks: ${error}. Fix them and answer again.`;
  }
}
