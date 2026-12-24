import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flow-page flex flex-1 flex-col">
      <header className="flex h-[60px] items-center justify-center border-b border-hairline bg-white md:h-auto md:border-0 md:bg-transparent md:pt-10">
        <Link href="/" aria-label="EliteCadet home" className="inline-flex min-h-11 items-center font-[family-name:var(--font-serif)] text-[19px] font-bold text-ink md:text-[24px]">
          EliteCadet
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-14 pb-12 md:items-center md:px-8 md:py-16">
        <section
          aria-labelledby="not-found-title"
          className="flex w-full max-w-[560px] flex-col gap-3 rounded-panel border border-hairline bg-white px-5 pt-7 pb-6 md:gap-3.5 md:px-11 md:pt-11 md:pb-10"
        >
          <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-ink md:size-12">
            <SearchX size={20} strokeWidth={1.8} className="text-ink" />
          </span>
          <p className="label-muted">Page not found</p>
          <h1 id="not-found-title" className="text-[24px] leading-snug font-bold text-ink md:text-[30px]">
            We couldn&apos;t find that page
          </h1>
          <p className="text-[16px] leading-relaxed text-ink-secondary">
            It may have moved, or you may not have access to it. Check the address, or start again from your home page.
          </p>
          <Button asChild size="primary" className="mt-2.5 min-h-13 w-full text-[16px] md:w-fit md:px-[26px]">
            <Link href="/">Go to the home page</Link>
          </Button>
        </section>
      </main>
    </div>
  );
}
