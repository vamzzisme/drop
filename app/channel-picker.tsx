"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CHANNELS } from "@/lib/channels";

/** Inline dropdown inside the bot's sentence: the selected channel is the one the bot watches. */
export default function ChannelPicker({ current }: { current: string }) {
  const router = useRouter();
  const [id, setId] = useState(current);
  const [note, setNote] = useState("");

  async function pick(next: string) {
    const prev = id;
    setId(next); setNote("Saving…");
    try {
      const res = await fetch("/api/channel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: next }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `Request failed (${res.status})`);
      setNote("✓ saved");
      router.refresh();
    } catch (err) { setId(prev); setNote((err as Error).message); }
  }

  return (
    <>
      <select
        value={id}
        onChange={(e) => pick(e.target.value)}
        aria-label="YouTube channel the bot watches"
        className="cursor-pointer rounded-md border border-line bg-panel px-2 py-0.5 text-paper hover:border-paper focus:border-flare focus:outline-none"
      >
        {CHANNELS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>{" "}
      <a href={`https://www.youtube.com/channel/${id}`} target="_blank" rel="noreferrer" className="text-muted hover:text-paper" title="Open the channel on YouTube">↗</a>
      {note && <span role="status" className="ml-1 text-sm text-flare">{note}</span>}
    </>
  );
}
