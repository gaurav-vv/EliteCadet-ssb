"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ErrorState } from "@/components/ui/error-state";

// The error boundary body for every workspace (app/*/error.tsx): plain words,
// a retry, and a way home — never the technical error (AGENTS.md §12).
export function RouteError({ reset, home, digest }: { reset: () => void; home: string; digest?: string }) {
  useEffect(() => {
    // Logged for the server/browser console only; the user sees plain words.
    if (digest) console.error("route error", digest);
  }, [digest]);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[28px] font-bold text-ink">Something went wrong</h1>
      <ErrorState message="This page didn't load properly. Please try again — nothing you saved has been lost." onRetry={reset} />
      <Link href={home} className="inline-flex min-h-11 w-fit items-center text-sm text-brand-accent hover:underline">
        Go to your dashboard
      </Link>
    </div>
  );
}
