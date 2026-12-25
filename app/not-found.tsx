import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flow-page mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <SearchX aria-hidden="true" size={24} className="text-ink-secondary" />
      <h1 className="text-[22px] font-bold text-ink">We couldn&apos;t find that page</h1>
      <p className="text-[14px] text-ink-secondary">It may have moved, or you may not have access to it.</p>
      <Link href="/" className="inline-flex min-h-11 items-center text-sm text-brand-accent hover:underline">
        Go to the home page
      </Link>
    </main>
  );
}
