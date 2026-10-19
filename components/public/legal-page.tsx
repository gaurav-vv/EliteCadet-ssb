import Link from "next/link";

// Shared layout for the privacy notice and terms. Bracketed [placeholders]
// are filled in by the owner before launch (status.md → Blockers, T109).
export function LegalPage({ eyebrow, title, updated, children }: { eyebrow: string; title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="bg-[var(--site-bg-soft)]">
      <article className="legal mx-auto flex w-full max-w-[720px] flex-col gap-5 px-4 py-12 text-[0.9375rem] leading-relaxed text-[var(--site-navy)] sm:px-6 sm:py-16">
        <div className="flex flex-col gap-2">
          <p className="site-eyebrow">{eyebrow}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-[var(--site-muted)]">Last updated {updated}</p>
        </div>
        {children}
        <p className="text-sm text-[var(--site-muted)]">
          See also our <Link href="/privacy" className="underline">privacy notice</Link> and <Link href="/terms" className="underline">terms of use</Link>.
        </p>
      </article>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
