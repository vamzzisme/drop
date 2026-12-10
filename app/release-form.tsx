"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Copy } from "@/lib/schema";

const LINK_NAMES: Record<string, string> = {
  "open.spotify.com": "Spotify", "music.apple.com": "Apple Music", "music.youtube.com": "YouTube Music",
  "www.youtube.com": "YouTube", "youtu.be": "YouTube", "www.instagram.com": "Instagram", "soundcloud.com": "SoundCloud",
};

export const field = "w-full rounded-xl border border-line bg-ink px-4 py-3 text-paper placeholder:text-muted/60 focus:border-paper focus:outline-none";

export async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: `Request failed (${res.status})` }));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

/** Step 2. With `copy` (from the Idea machine) the page uses it; without, the server has AI write it from the video. */
export default function ReleaseForm({ copy }: { copy?: { title: string } & Pick<Copy, "hook" | "description" | "hashtags" | "credits"> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const lines = (k: string) => String(f.get(k) ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
    setBusy(true); setError("");
    try {
      const { id } = await post<{ id: string }>("/api/release", {
        videoUrl: f.get("videoUrl"),
        artist: String(f.get("artist") ?? "").trim(),
        ...(copy && { title: copy.title, hook: copy.hook, about: copy.description, hashtags: copy.hashtags }),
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
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-line bg-panel p-5">
      {copy && (
        <>
          <h3 className="font-serif text-2xl"><span className="mr-2 text-flare">2</span>Make it a release page</h3>
          <p className="text-sm text-muted">Paste the YouTube link once it&apos;s up. The page uses the title you picked and the copy above.</p>
        </>
      )}
      <input name="videoUrl" required className={field} placeholder="YouTube link, e.g. https://youtu.be/…" aria-label="YouTube link" />
      <input name="artist" maxLength={100} className={field} placeholder={copy ? "Artist or studio name" : "Artist (optional, defaults to the channel name)"} aria-label="Artist" />
      <textarea name="credits" rows={3} className={field} aria-label="Credits, one per line"
        defaultValue={copy?.credits.map((c) => `${c.role}: ${c.name}`).join("\n")}
        placeholder={"Credits, one per line (optional)\nMusic: Name\nDirector: Name"} />
      <textarea name="links" rows={2} className={field} aria-label="Streaming links, one per line"
        placeholder={"Streaming links, one per line (optional)\nhttps://open.spotify.com/…"} />
      {error && <p role="alert" className="rounded-xl border border-flare/40 bg-flare/10 px-4 py-3 text-sm">{error}</p>}
      <button disabled={busy} className="rounded-full bg-paper px-6 py-3 font-medium text-ink hover:bg-white disabled:opacity-60">
        {busy ? (copy ? "Publishing…" : "Writing the copy and publishing…") : "Publish page"}
      </button>
    </form>
  );
}
