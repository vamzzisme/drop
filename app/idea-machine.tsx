"use client";

import { useState } from "react";
import type { Copy } from "@/lib/schema";
import ReleaseForm, { field, post } from "./release-form";

const PHONE_CUT = 60; // roughly where YouTube's phone layout starts cutting a title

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
  const [topic, setTopic] = useState("");
  const [context, setContext] = useState("");
  const [copy, setCopy] = useState<Copy | null>(null);
  const [pick, setPick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const c = await post<Copy>("/api/generate", { topic, context });
      setCopy(c); setPick(0);
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  return (
    <div className="space-y-8">
      <form onSubmit={generate} className="space-y-3">
        <input className={`${field} text-lg`} value={topic} onChange={(e) => setTopic(e.target.value)} required minLength={2} maxLength={200}
          placeholder="What's the release? e.g. a lo-fi Telugu love song about monsoon in Hyderabad" aria-label="Song or film topic" />
        <textarea className={field} rows={2} value={context} onChange={(e) => setContext(e.target.value)} maxLength={2000}
          placeholder="Optional: artist, mood, credits, anything true the copy should use" aria-label="Extra context" />
        <button disabled={busy} className="rounded-full bg-flare px-6 py-3 font-medium text-ink hover:brightness-110 disabled:opacity-60">
          {busy ? "Writing…" : copy ? "Generate again" : "Generate titles"}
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

          <ReleaseForm key={copy.hook} copy={{ title: copy.titles[pick], hook: copy.hook, description: copy.description, hashtags: copy.hashtags, credits: copy.credits }} />
        </div>
      )}
    </div>
  );
}
