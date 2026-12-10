import Link from "next/link";
import { connection } from "next/server";
import { CHANNEL_ID } from "@/lib/bot";
import { minutesSinceChecks, recentBotReleases } from "@/lib/store";
import { thumb } from "@/lib/youtube";
import CheckButton from "./check-button";
import IdeaMachine from "./idea-machine";
import ReleaseForm from "./release-form";

const STEPS = [
  { id: "idea", name: "Idea machine", short: "Ideas", what: "Before the video is out. Describe the song or film and AI writes 5 YouTube titles, a description, hashtags and a hook to paste into YouTube." },
  { id: "page", name: "Release page", short: "Page", what: "Video already on YouTube? Paste its link. AI writes the copy and you get one shareable page with the player, credits and streaming links." },
  { id: "bot", name: "Release bot", short: "Bot", what: "Watches a YouTube channel. When a new video goes up, it writes the copy, makes the page and posts it to Discord on its own." },
];

const link = "text-paper underline decoration-line underline-offset-4 hover:decoration-paper";

function ago(min: number | null) {
  if (min === null) return "no check recorded yet";
  return min < 1 ? "just now" : min < 60 ? `${min} min ago` : `${Math.floor(min / 60)} h ${min % 60} min ago`;
}

function Heading({ n, id, children }: { n: number; id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="mb-3 scroll-mt-24 font-serif text-4xl">
      <span className="mr-3 text-flare">{n}</span>{children}
    </h2>
  );
}

export default async function Home() {
  await connection(); // the bot list changes between requests
  const [recent, last] = await Promise.all([recentBotReleases(), minutesSinceChecks()]);

  return (
    <>
      <nav className="sticky top-0 z-10 border-b border-line bg-ink/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-1 overflow-x-auto px-5 py-3 text-sm">
          <a href="#top" className="mr-1 shrink-0 text-xs uppercase tracking-[0.3em] text-flare sm:mr-3">Drop</a>
          {STEPS.map((s, i) => (
            <a key={s.id} href={`#${s.id}`} className="shrink-0 rounded-full px-2 py-1.5 text-muted hover:bg-panel hover:text-paper sm:px-3">
              <span className="text-flare">{i + 1}</span> <span className="sm:hidden">{s.short}</span><span className="hidden sm:inline">{s.name}</span>
            </a>
          ))}
          <a href="https://github.com/vamzzisme/drop" target="_blank" rel="noreferrer" className="ml-auto shrink-0 rounded-full px-2 py-1.5 text-muted hover:text-paper sm:px-3">GitHub ↗</a>
        </div>
      </nav>

      <main id="top" className="mx-auto max-w-3xl px-5 py-14 sm:py-20">
        <header className="mb-20">
          <p className="mb-4 text-xs uppercase tracking-[0.3em] text-flare">Drop · studio tool</p>
          <h1 className="font-serif text-5xl leading-[1.05] sm:text-7xl">From idea to release post, without the busywork.</h1>
          <p className="mt-6 max-w-xl text-lg text-muted">Three tools in one flow, for a studio that puts out AI films and music on YouTube.</p>
          <ol className="mt-8 grid gap-3 text-sm sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="flex h-full flex-col rounded-xl border border-line p-4 hover:border-paper">
                  <span className="font-medium"><span className="mr-2 font-serif text-xl text-flare">{i + 1}</span>{s.name}</span>
                  <span className="mt-2 text-muted">{s.what}</span>
                  <span className="mt-auto pt-3 text-flare">Go to step {i + 1} ↓</span>
                </a>
              </li>
            ))}
          </ol>
        </header>

        <section className="mb-24">
          <Heading n={1} id="idea">Idea machine</Heading>
          <p className="mb-3 text-muted">
            For when the video isn&apos;t out yet. Describe the song or film, plus anything true the copy should use (artist, mood, credits),
            and Gemini writes the YouTube title, description and hashtags. When the video is up, the form under your copy turns it into a release page.
          </p>
          <p className="mb-6 text-sm text-muted">
            Before you see it, Drop checks the answer: each title fits YouTube&apos;s 100-character limit, the description fits its 5,000-character limit,
            and there are 3 to 15 hashtags, each one word starting with #. If the AI breaks a rule, Drop sends it back once with the errors. If it fails again,
            you get an error message, never broken copy.
          </p>
          <IdeaMachine />
        </section>

        <section className="mb-24">
          <Heading n={2} id="page">Release page</Heading>
          <p className="mb-6 text-muted">
            Video already on YouTube? Paste its link. Drop looks up the title and channel, Gemini writes the copy, and you get a page at{" "}
            <code className="text-paper">/r/&lt;video id&gt;</code> with the player, credits and streaming links, plus a preview card when the link
            is shared on Discord, X or WhatsApp. Everything below the link is optional.
          </p>
          <ReleaseForm />
          {recent[0] && (
            <p className="mt-4 text-sm text-muted">
              <Link href={`/r/${recent[0].id}`} className={link}>See an example page →</Link>
            </p>
          )}
        </section>

        <section>
          <Heading n={3} id="bot">Release bot</Heading>
          <p className="mb-3 text-muted">
            Watches{" "}
            <a className={link} href={`https://www.youtube.com/channel/${CHANNEL_ID}`} target="_blank" rel="noreferrer">this YouTube channel</a>.
            A timer (Upstash QStash) asks Drop to check it every 15 minutes. Each upload it hasn&apos;t seen gets AI copy, its own release page and a Discord post.
            Every video is posted once, however often the bot checks.
          </p>
          <p className="mb-6 text-sm text-muted">
            Timer last checked: <span className="text-paper">{ago(last.timer)}</span> · Button last checked: <span className="text-paper">{ago(last.button)}</span>
          </p>
          <CheckButton />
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

        <footer className="mt-24 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-sm text-muted">
          <p>
            Built by{" "}
            <a className={link} href="https://github.com/vamzzisme" target="_blank" rel="noreferrer">P Vamshi Krishna</a>{" "}
            for The Moon Devs take-home
          </p>
          <a href="#top" className="hover:text-paper">Back to top ↑</a>
        </footer>
      </main>
    </>
  );
}
