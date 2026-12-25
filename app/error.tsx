"use client";

import { RouteError } from "@/components/ui/route-error";

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flow-page mx-auto w-full max-w-xl flex-1 px-6 py-16">
      <RouteError reset={reset} home="/" digest={error.digest} />
    </main>
  );
}
