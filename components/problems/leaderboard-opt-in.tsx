"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { setLeaderboardOptInAction } from "@/lib/actions/problems";
import { safeAction } from "@/lib/utils/safe-action";

// Joining is the student's choice and off by default; leaving takes effect at once. The same
// choice shows the student's first name in the weekly contest ranking (0047 contest_ranking),
// so the text says so in both states (audit item 25).
export function LeaderboardOptIn({ joined }: { joined: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(joined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justChanged, setJustChanged] = useState(false);

  async function toggle() {
    setBusy(true);
    setError(null);
    const result = await safeAction(setLeaderboardOptInAction(!on));
    setBusy(false);
    if (!result.ok) {
      setError(result.error?.message ?? "We couldn't change your setting. Please try again.");
      return;
    }
    setOn(!on);
    setJustChanged(true);
    router.refresh();
  }

  return (
    <section aria-labelledby="leaderboard-choice" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
      <p className="label-muted">Your choice</p>
      <h2 id="leaderboard-choice" className="text-[20px] leading-snug font-bold text-ink">
        {on ? "You're on the leaderboard" : "You're not on the leaderboard"}
      </h2>
      <p className="text-[15px] leading-relaxed text-ink-secondary">
        {on
          ? "Others see your first name, how many problems you solved, and your weekly contest score and rank. You can leave at any time."
          : "If you join, others see only your first name, how many problems you solved, and your weekly contest score and rank."}
      </p>
      <Button type="button" variant={on ? "outline" : "default"} size="primary" className="w-full sm:w-fit" disabled={busy} onClick={toggle}>
        {busy ? "Saving…" : on ? "Leave the leaderboard" : "Join the leaderboard"}
      </Button>
      {justChanged && !error && (
        <p role="status" className="text-[14px] font-semibold text-brand-accent">
          {on ? "Done. You can leave at any time." : "Done. You're no longer on the leaderboard."}
        </p>
      )}
      {error && (
        <p role="alert" className="text-[14px] text-danger-text">
          {error}
        </p>
      )}
    </section>
  );
}
