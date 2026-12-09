import Link from "next/link";
import { connection } from "next/server";
import { CHANNEL_ID } from "@/lib/bot";
import { recentBotReleases } from "@/lib/store";
import { thumb } from "@/lib/youtube";
import IdeaMachine from "./idea-machine";
import ReplayButton from "./replay-button";

export default async function Home() {
  await connection(); // the bot list changes between requests
  const recent = await recentBotReleases();

  return (
    <main className="mx-auto max-w-3xl px-5 py-14 sm:py-20">
      <header className="mb-16">
        <p className="mb-4 text-xs uppercase tracking-[0.3em] text-flare">Drop · studio tool</p>
        <h1 className="font-serif text-5xl leading-[1.05] sm:text-7xl">From idea to release post, without the busywork.</h1>
        <p className="mt-6 max-w-xl text-lg text-muted">
          Write the YouTube copy, publish a release page, and let the bot post every new upload to Discord.
        </p>
        <ol className="mt-8 grid gap-3 text-sm sm:grid-cols-3">
          {["Idea machine writes titles, description, hashtags", "One click turns it into a release page", "The bot posts each new upload to Discord"].map((s, i) => (
            <li key={s} className="rounded-xl border border-line p-4"><span className="mr-2 font-serif text-xl text-flare">{i + 1}</span>{s}</li>
          ))}
        </ol>
      </header>

      <section className="mb-20">
        <h2 className="mb-2 font-serif text-4xl">Idea machine</h2>
        <p className="mb-6 text-muted">Describe the song or film. Gemini writes the copy; every answer is checked against YouTube&apos;s limits before you see it.</p>
        <IdeaMachine />
      </section>

      <section>
        <h2 className="mb-2 font-serif text-4xl">Release bot</h2>
        <p className="mb-6 text-muted">
          Watching{" "}
          <a className="text-paper underline decoration-line underline-offset-4 hover:decoration-paper" href={`https://www.youtube.com/channel/${CHANNEL_ID}`} target="_blank" rel="noreferrer">
            this YouTube channel
          </a>{" "}
          every 15 minutes. Each new upload gets AI copy, its own release page and a Discord post.
        </p>
        <ReplayButton />
        {recent.length > 0 ? (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {recent.map((r) => (
              <li key={r.id}>
                <Link href={`/r/${r.id}`} className="group block overflow-hidden rounded-2xl border border-line bg-panel hover:border-paper">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb(r.videoId)} alt="" className="aspect-video w-full object-cover opacity-90 group-hover:opacity-100" />
                  <div className="p-4">
                    <p className="line-clamp-2 font-medium">{r.title}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-muted">{r.hook}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-8 rounded-xl border border-dashed border-line p-6 text-sm text-muted">No bot posts yet. New uploads show up here as the bot posts them.</p>
        )}
      </section>

      <footer className="mt-24 border-t border-line pt-6 text-sm text-muted">
        Built for The Moon Devs take-home · Next.js, Gemini, Upstash, GitHub Actions, Discord webhooks
      </footer>
    </main>
  );
}
