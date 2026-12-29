import Link from 'next/link';

export type Part = { title: string; text: string[] };

/** Plain reading page, for privacy and terms. */
export default function TextPage({ title, updated, parts }: { title: string; updated: string; parts: Part[] }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-6">
      <Link href="/" className="text-sm font-semibold tracking-tight">Meso &amp; Diet</Link>
      <h1 className="mt-12 text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
      {parts.map((part) => (
        <section key={part.title} className="mt-8">
          <h2 className="text-lg font-semibold">{part.title}</h2>
          {part.text.map((p) => <p key={p} className="mt-2 leading-relaxed text-muted">{p}</p>)}
        </section>
      ))}
      <nav aria-label="More" className="mt-12 flex gap-6 border-t border-line py-6 text-sm text-muted">
        <Link href="/privacy" className="hover:text-fg">Privacy</Link>
        <Link href="/terms" className="hover:text-fg">Terms</Link>
      </nav>
    </main>
  );
}
