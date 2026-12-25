"use client";

import { useEffect, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

// While something is being prepared, re-check every few seconds for a few
// minutes, then stop. When it stops, <StillPreparing /> (shown inside the
// waiting message) tells the student and offers "Check again", which checks
// once and starts another round of checks. A tiny shared store links the two,
// so pages keep rendering <PendingRefresh /> exactly as before.

let stalled = false;
let round = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
function setStalled(next: boolean) {
  if (stalled === next) return;
  stalled = next;
  emit();
}
function checkAgain() {
  round += 1;
  stalled = false;
  emit();
}

export function PendingRefresh({ active, intervalMs = 8000, maxMs = 180_000 }: { active: boolean; intervalMs?: number; maxMs?: number }) {
  const router = useRouter();
  const currentRound = useSyncExternalStore(subscribe, () => round, () => 0);
  useEffect(() => {
    if (!active) return;
    setStalled(false);
    const started = Date.now();
    const id = setInterval(() => {
      if (Date.now() - started > maxMs) {
        clearInterval(id);
        setStalled(true);
      } else router.refresh();
    }, intervalMs);
    return () => {
      clearInterval(id);
      setStalled(false);
    };
  }, [active, intervalMs, maxMs, router, currentRound]);
  return null;
}

/** Shown only after <PendingRefresh /> on the same page has stopped checking. */
export function StillPreparing() {
  const router = useRouter();
  const isStalled = useSyncExternalStore(subscribe, () => stalled, () => false);
  const [checking, start] = useTransition();
  if (!isStalled && !checking) return null;
  return (
    <div className="flex flex-col items-center gap-2 pt-2">
      <p className="text-[13px] text-ink">Still preparing. It&apos;s taking longer than usual.</p>
      <Button
        type="button"
        variant="outline"
        size="primary"
        disabled={checking}
        onClick={() =>
          start(() => {
            checkAgain();
            router.refresh();
          })
        }
      >
        <RefreshCw aria-hidden="true" />
        {checking ? "Checking…" : "Check again"}
      </Button>
    </div>
  );
}
