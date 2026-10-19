import Link from "next/link";

export function SiteFooter() {
  return (
    <footer id="about" className="scroll-mt-20 border-t border-[var(--site-line)] bg-[var(--site-bg-soft)]">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm text-[var(--site-muted)] sm:px-6 lg:px-12">
        <p>© {new Date().getFullYear()} EliteCadet. All rights reserved.</p>
        <nav aria-label="Legal" className="flex gap-4">
          <Link href="/privacy" className="inline-flex min-h-11 items-center hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="inline-flex min-h-11 items-center hover:underline">
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}
