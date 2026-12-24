import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { SiteMobileMenu } from "@/components/layout/site-mobile-menu";
import { SITE_NAV_LINKS } from "@/components/layout/site-nav-links";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--site-line)] bg-[var(--site-bg)]">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-12">
        <Link href="/" className="site-link flex shrink-0 items-center gap-2 text-[var(--site-navy)]" aria-label="EliteCadet home">
          <BrandLogo size={36} />
          <span className="font-[family-name:var(--font-serif)] text-xl font-bold">EliteCadet</span>
        </Link>

        <nav aria-label="Primary" className="mr-auto ml-6 hidden items-center gap-1 lg:flex">
          {SITE_NAV_LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="site-link inline-flex min-h-11 items-center px-3 text-[15px] whitespace-nowrap text-[var(--site-muted)]">
              {label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex xl:gap-3">
          {/* The page's own main action is its one filled button, so the header's are outline or text (§7.0). */}
          <Link href="/request-demo" className="site-link inline-flex min-h-11 items-center px-2 text-sm whitespace-nowrap">
            Request a demo
          </Link>
          <Link href="/login" className="site-btn site-btn-secondary site-btn-sm">
            Log in
          </Link>
          <Link href="/signup" className="site-btn site-btn-secondary site-btn-sm">
            Get started
          </Link>
        </div>

        <SiteMobileMenu />
      </div>
    </header>
  );
}
