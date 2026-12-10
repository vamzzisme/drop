"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ReplayButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function replay() {
    setBusy(true); setMsg("");
    try {
      const res = await fetch("/api/replay", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Failed (${res.status})`);
      setMsg(!data.posted?.length ? "Nothing new to post."
        : data.discord ? "Posted to Discord. The new page is below."
        : "Page created below. Discord skipped: no DISCORD_WEBHOOK_URL set.");
      router.refresh();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button onClick={replay} disabled={busy} className="rounded-full border border-flare px-5 py-2.5 text-sm font-medium text-flare hover:bg-flare hover:text-ink disabled:opacity-60">
        {busy ? "Running the bot…" : "Replay latest upload"}
      </button>
      <span role="status" className="text-sm text-muted">{msg || "Treats the newest upload as if it just landed: copy, page, Discord post."}</span>
    </div>
  );
}
