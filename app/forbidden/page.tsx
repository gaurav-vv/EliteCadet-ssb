import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Forbidden" };

export default function ForbiddenPage() {
  return (
    <div className="flow-page flex flex-1 flex-col">
      <header className="flex h-[60px] items-center justify-center border-b border-hairline bg-white md:h-auto md:border-0 md:bg-transparent md:pt-10">
        <Link href="/" aria-label="EliteCadet home" className="inline-flex min-h-11 items-center font-[family-name:var(--font-serif)] text-[19px] font-bold text-ink md:text-[24px]">
          EliteCadet
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-14 pb-12 md:items-center md:px-8 md:py-16">
        <section
          aria-labelledby="forbidden-title"
          className="flex w-full max-w-[560px] flex-col gap-3 rounded-panel border border-hairline bg-white px-5 pt-7 pb-6 md:gap-3.5 md:px-11 md:pt-11 md:pb-10"
        >
          <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-ink md:size-12">
            <Lock size={22} strokeWidth={1.8} className="text-ink" />
          </span>
          <p className="label-muted">No access</p>
          <h1 id="forbidden-title" className="text-[24px] leading-snug font-bold text-ink md:text-[30px]">
            You don&apos;t have access to this area
          </h1>
          <p className="text-[16px] leading-relaxed text-ink-secondary">
            Your account doesn&apos;t have permission to open this page. If you think it should, ask an admin for access.
          </p>
          <div className="mt-2.5 border-t border-(--rule) pt-[22px]">
            <Button asChild size="primary" className="min-h-13 w-full px-[26px] text-[16px] md:w-fit">
              <Link href="/">
                <ArrowLeft aria-hidden="true" size={16} />
                Back to home
              </Link>
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
