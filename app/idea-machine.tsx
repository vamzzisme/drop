"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Copy } from "@/lib/schema";

const PHONE_CUT = 60; // roughly where YouTube's phone layout starts cutting a title

const LINK_NAMES: Record<string, string> = {
  "open.spotify.com": "Spotify", "music.apple.com": "Apple Music", "music.youtube.com": "YouTube Music",
  "www.youtube.com": "YouTube", "youtu.be": "YouTube", "www.instagram.com": "Instagram", "soundcloud.com": "SoundCloud",
};

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: `Request failed (${res.status})` }));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1200); }, () => {})}
      className="shrink-0 rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-paper hover:text-paper"
    >
      {done ? "Copied" : label}
    </button>
  );
}

export default function IdeaMachine() {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [context, setContext] = useState("");
  const [copy, setCopy] = useState<Copy | null>(null);
  const [pick, setPick] = useState(0);
  const [busy, setBusy] = useState<"gen" | "page" | null>(null);
  const [error, setError] = useState("");

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy("gen"); setError("");
    try {
      const c = await post<Copy>("/api/generate", { topic, context });
      setCopy(c); setPick(0);
    } catch (err) { setError((err as Error).message); }
    setBusy(null);
  }

  async function makePage(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!copy) return;
    const f = new FormData(e.currentTarget);
    const lines = (k: string) => String(f.get(k) ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
    setBusy("page"); setError("");
    try {
      const { id } = await post<{ id: string }>("/api/release", {
        videoUrl: f.get("videoUrl"),
        title: copy.titles[pick],
        artist: String(f.get("artist") ?? "").trim(),
        hook: copy.hook,
        about: copy.description,
        hashtags: copy.hashtags,
        credits: lines("credits").map((l) => {
          const [role, ...name] = l.split(":");
          return name.length ? { role: role.trim(), name: name.join(":").trim() } : { role: "", name: l };
        }),
        links: lines("links").map((url) => {
          try { return { label: LINK_NAMES[new URL(url).hostname] ?? new URL(url).hostname, url }; }
          catch { return { label: url, url }; } // server rejects it with a clear message
        }),
      });
      router.push(`/r/${id}`);
    } catch (err) { setError((err as Error).message); setBusy(null); }
  }

  const field = "w-full rounded-xl border border-line bg-ink px-4 py-3 text-paper placeholder:text-muted/60 focus:border-paper focus:outline-none";

  return (
    <div className="space-y-8">
      <form onSubmit={generate} className="space-y-3">
        <input className={`${field} text-lg`} value={topic} onChange={(e) => setTopic(e.target.value)} required minLength={2} maxLength={200}
          placeholder="What's the release? e.g. a lo-fi Telugu love song about monsoon in Hyderabad" aria-label="Song or film topic" />
        <textarea className={field} rows={2} value={context} onChange={(e) => setContext(e.target.value)} maxLength={2000}
          placeholder="Optional: artist, mood, credits, anything true the copy should use" aria-label="Extra context" />
        <button disabled={busy !== null} className="rounded-full bg-flare px-6 py-3 font-medium text-ink hover:brightness-110 disabled:opacity-60">
          {busy === "gen" ? "Writing…" : copy ? "Generate again" : "Generate titles"}
        </button>
      </form>

      {error && <p role="alert" className="rounded-xl border border-flare/40 bg-flare/10 px-4 py-3 text-sm">{error}</p>}

      {copy && (
        <div className="space-y-8">
          <section>
            <h3 className="mb-3 text-xs uppercase tracking-[0.2em] text-muted">Titles · pick one for the page</h3>
            <ul className="space-y-2">
              {copy.titles.map((t, i) => (
                <li key={i}>
                  <label className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${pick === i ? "border-flare bg-flare/5" : "border-line"}`}>
                    <input type="radio" name="title" checked={pick === i} onChange={() => setPick(i)} className="accent-flare" />
                    <span className="flex-1">
                      {t.slice(0, PHONE_CUT)}
                      {t.length > PHONE_CUT && <span className="text-muted/50" title="Likely cut off on phones">{t.slice(PHONE_CUT)}</span>}
                    </span>
                    <span className={`text-xs tabular-nums ${t.length > PHONE_CUT ? "text-flare" : "text-muted"}`}>{t.length}/100</span>
                    <CopyButton text={t} />
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted">Grey text is past ~{PHONE_CUT} characters, where phones usually cut titles off.</p>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs uppercase tracking-[0.2em] text-muted">Description</h3>
              <CopyButton text={`${copy.description}\n\n${copy.hashtags.join(" ")}`} label="Copy with hashtags" />
            </div>
            <p className="whitespace-pre-wrap rounded-xl border border-line bg-panel p-4 text-sm leading-relaxed">{copy.description}</p>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs uppercase tracking-[0.2em] text-muted">Hashtags · first 3 show above the title</h3>
              <CopyButton text={copy.hashtags.join(" ")} />
            </div>
            <div className="flex flex-wrap gap-2">
              {copy.hashtags.map((h, i) => (
                <span key={h} className={`rounded-full px-3 py-1 text-sm ${i < 3 ? "bg-paper text-ink" : "border border-line text-muted"}`}>{h}</span>
              ))}
            </div>
          </section>

          <form onSubmit={makePage} className="space-y-3 rounded-2xl border border-line bg-panel p-5">
            <h3 className="font-serif text-2xl"><span className="mr-2 text-flare">2</span>Make it a release page</h3>
            <p className="text-sm text-muted">Paste the YouTube link once it&apos;s up. The page uses the title you picked and the copy above.</p>
            <input name="videoUrl" required className={field} placeholder="YouTube link, e.g. https://youtu.be/…" aria-label="YouTube link" />
            <input name="artist" maxLength={100} className={field} placeholder="Artist or studio name" aria-label="Artist" />
            <textarea name="credits" rows={3} className={field} aria-label="Credits, one per line"
              defaultValue={copy.credits.map((c) => `${c.role}: ${c.name}`).join("\n")}
              placeholder={"Credits, one per line\nMusic: Name\nDirector: Name"} />
            <textarea name="links" rows={2} className={field} aria-label="Streaming links, one per line"
              placeholder={"Streaming links, one per line (optional)\nhttps://open.spotify.com/…"} />
            <button disabled={busy !== null} className="rounded-full bg-paper px-6 py-3 font-medium text-ink hover:bg-white disabled:opacity-60">
              {busy === "page" ? "Publishing…" : "Publish page"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
