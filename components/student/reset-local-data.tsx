"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

const LOCAL_KEYS = [
  "ssb-resources-read",
  "ssb-interview-piq",
  "ssb-piq-answers",
  "ssb-journey-self-assessment",
];

// Data kept only in this browser (PIQ form, self-assessment, read marks):
// clearing it never touches the account (T123, Field Manual card).
export function ResetLocalData() {
  const [message, setMessage] = useState<string | null>(null);

  function handleReset() {
    try {
      LOCAL_KEYS.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      // Private browsing / blocked storage — nothing to clear either way.
    }
    setMessage("Cleared. Refresh Home to see a fresh start.");
  }

  return (
    <section aria-labelledby="local-data" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
      <h2 id="local-data" className="label-muted">
        Saved in this browser
      </h2>
      <p className="text-[15px] leading-relaxed text-ink-secondary">
        Your PIQ form and self-assessment are kept on this device only. Clearing them doesn&apos;t touch your profile, practice or diagnostic.
      </p>
      <Button type="button" size="primary" variant="outline" className="w-fit border-ink text-ink" onClick={handleReset}>
        Clear browser data
      </Button>
      <p role="status" className="text-[14px] leading-normal text-ink empty:hidden">
        {message}
      </p>
    </section>
  );
}
