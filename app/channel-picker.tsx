"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CHANNELS } from "@/lib/channels";

type Channel = { id: string; name: string };
const OTHER = "other";

/** Inline dropdown inside the bot's sentence: the selected channel is the one the bot watches. */
export default function ChannelPicker({ current }: { current: Channel }) {
  const router = useRouter();
  const [channel, setChannel] = useState(current);
  const [other, setOther] = useState(false);
  const [input, setInput] = useState("");
  const [note, setNote] = useState("");
  const options = CHANNELS.some((c) => c.id === channel.id) ? CHANNELS : [...CHANNELS, channel];

  async function save(body: { id: string } | { input: string }) {
    setNote("Saving…");
    try {
      const res = await fetch("/api/channel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      setChannel(data); setOther(false); setInput(""); setNote("✓ saved");
      router.refresh();
    } catch (err) { setNote((err as Error).message); }
  }

  const box = "rounded-md border border-line bg-panel px-2 py-0.5 text-paper hover:border-paper focus:border-flare focus:outline-none";
  return (
    <>
      <select
        value={other ? OTHER : channel.id}
        onChange={(e) => { setNote(""); if (e.target.value === OTHER) setOther(true); else { setOther(false); save({ id: e.target.value }); } }}
        aria-label="YouTube channel the bot watches"
        className={`cursor-pointer ${box}`}
      >
        {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        <option value={OTHER}>Other channel…</option>
      </select>{" "}
      {other ? (
        // a span, not a form: this sits inside the sentence's <p>
        <span className="mt-2 flex gap-2">
          <input autoFocus value={input} onKeyDown={(e) => e.key === "Enter" && input.trim() && save({ input })} onChange={(e) => setInput(e.target.value)} maxLength={200} className={`min-w-0 flex-1 ${box}`}
            placeholder="YouTube channel link or @handle" aria-label="YouTube channel link or @handle" />
          <button type="button" disabled={!input.trim()} onClick={() => save({ input })} className="rounded-full bg-paper px-3 text-sm text-ink hover:bg-white disabled:opacity-60">Watch</button>
          <button type="button" onClick={() => { setOther(false); setNote(""); }} className="text-sm text-muted hover:text-paper">Cancel</button>
        </span>
      ) : (
        <a href={`https://www.youtube.com/channel/${channel.id}`} target="_blank" rel="noreferrer" className="text-muted hover:text-paper" title="Open the channel on YouTube">↗</a>
      )}
      {note && <span role="status" className="ml-1 text-sm text-flare">{note}</span>}
    </>
  );
}
