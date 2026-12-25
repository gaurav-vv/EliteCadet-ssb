"use client";

import { RouteError } from "@/components/ui/route-error";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError reset={reset} home="/academy" digest={error.digest} />;
}
