import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getRelease } from "@/lib/store";
import { thumb } from "@/lib/youtube";

async function load(params: PageProps<"/r/[id]">["params"]) {
  await connection(); // releases are created at runtime; never prerender or cache a 404
  const { id } = await params;
  return getRelease(id);
}

export async function generateMetadata({ params }: PageProps<"/r/[id]">): Promise<Metadata> {
  const r = await load(params);
  if (!r) return { title: "Release not found" };
  const title = r.artist ? `${r.title} · ${r.artist}` : r.title;
  return {
    title,
    description: r.hook,
    openGraph: { title, description: r.hook, type: "music.song", images: [{ url: thumb(r.videoId), width: 480, height: 360 }] },
    twitter: { card: "summary_large_image", title, description: r.hook, images: [thumb(r.videoId)] },
  };
}

export default async function ReleasePage({ params }: PageProps<"/r/[id]">) {
  const r = await load(params);
  if (!r) notFound();

  return (
    <main className="relative min-h-screen overflow-hidden">
      {/* Blurred cover as the backdrop */}
      <div aria-hidden className="absolute inset-0 -z-10 scale-110 bg-cover bg-center opacity-40 blur-3xl" style={{ backgroundImage: `url(${thumb(r.videoId)})` }} />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-ink/40 via-ink/80 to-ink" />

      <article className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        <nav className="flex items-center justify-between text-sm">
          <Link href="/" className="text-muted hover:text-paper">← Back to Drop</Link>
          <Link href="/#idea" className="rounded-full border border-line px-4 py-1.5 hover:border-paper">Make your own</Link>
        </nav>

        <header className="mt-10 mb-8">
          <p className="mb-3 text-sm uppercase tracking-[0.2em] text-muted">{r.source === "bot" ? "New release" : "Out now"}{r.artist && ` · ${r.artist}`}</p>
          <h1 className="font-serif text-4xl leading-tight sm:text-6xl">{r.title}</h1>
          <p className="mt-4 text-lg text-paper/80">{r.hook}</p>
        </header>

        <div className="aspect-video overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl shadow-black/50">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${r.videoId}`}
            title={r.title}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>

        {r.links.length > 0 && (
          <nav aria-label="Listen and watch" className="mt-6 flex flex-wrap gap-3">
            {r.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="rounded-full bg-paper px-5 py-2.5 text-sm font-medium text-ink hover:bg-white">
                {l.label} ↗
              </a>
            ))}
          </nav>
        )}

        <div className="mt-12 grid gap-10 sm:grid-cols-[1fr_14rem]">
          <section>
            <h2 className="mb-3 text-xs uppercase tracking-[0.2em] text-muted">About</h2>
            <p className="whitespace-pre-wrap leading-relaxed text-paper/90">{r.about}</p>
            <p className="mt-6 flex flex-wrap gap-2">
              {r.hashtags.map((h) => <span key={h} className="rounded-full border border-line px-3 py-1 text-sm text-muted">{h}</span>)}
            </p>
          </section>

          {r.credits.length > 0 && (
            <section>
              <h2 className="mb-3 text-xs uppercase tracking-[0.2em] text-muted">Credits</h2>
              <dl className="space-y-3 text-sm">
                {r.credits.map((c, i) => (
                  <div key={i}>
                    {c.role && <dt className="text-muted">{c.role}</dt>}
                    <dd>{c.name}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>

        <footer className="mt-16 flex flex-wrap gap-3 border-t border-line pt-6 text-sm">
          <Link href="/#bot" className="rounded-full border border-line px-4 py-2 hover:border-paper">More releases from the bot</Link>
          <Link href="/#idea" className="rounded-full border border-line px-4 py-2 hover:border-paper">Make your own release page</Link>
        </footer>
      </article>
    </main>
  );
}
