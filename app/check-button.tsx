"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CheckButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function check() {
    setBusy(true); setMsg("");
    try {
      const res = await fetch("/api/check-now", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Failed (${res.status})`);
      const n = data.posted?.length ?? 0;
      setMsg(data.busy ? "Another check is running right now. Refresh in a minute to see what it found."
        : data.seeded ? `First check: recorded the ${data.seeded} latest uploads as already out. New ones get posted from now on.`
        : !n ? "No new uploads since the last check. Videos already posted are never posted again."
        : !data.discord ? `Made ${n} new page${n > 1 ? "s" : ""} below. Discord skipped: no DISCORD_WEBHOOK_URL set.`
        : `Posted ${n} new upload${n > 1 ? "s" : ""} to Discord. The new page${n > 1 ? "s are" : " is"} below.`);
      router.refresh();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button onClick={check} disabled={busy} className="rounded-full border border-flare px-5 py-2.5 text-sm font-medium text-flare hover:bg-flare hover:text-ink disabled:opacity-60">
        {busy ? "Checking the channel…" : "Check for new uploads now"}
      </button>
      <span role="status" className="text-sm text-muted">{msg || "Runs the same check as the timer, right now."}</span>
    </div>
  );
}
