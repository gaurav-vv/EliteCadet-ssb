"use client";

import { useRouter } from "next/navigation";

// A small inline "Try again" for one block that failed to load (audit item 11): it re-runs the
// page's server data fetch, like RetryErrorState, without taking over the whole block.
export function RetryLink({ label = "Try again" }: { label?: string }) {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.refresh()} className="inline-flex min-h-11 items-center text-[13px] font-medium text-brand-accent hover:underline">
      {label}
    </button>
  );
}
