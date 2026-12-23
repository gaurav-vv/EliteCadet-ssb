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
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2 rounded-card border border-hairline bg-white p-5">
      <p className="text-[15px] font-semibold text-ink">{on ? "You're on the leaderboard" : "You're not on the leaderboard"}</p>
      <p className="text-[14px] text-ink-secondary">
        {on
          ? "Others see your first name, how many problems you solved, and your weekly contest score and rank. You can leave at any time."
          : "If you join, others see only your first name, how many problems you solved, and your weekly contest score and rank."}
      </p>
      <Button type="button" variant={on ? "outline" : "default"} size="lg" className="self-start" disabled={busy} onClick={toggle}>
        {busy ? "Saving…" : on ? "Leave the leaderboard" : "Join the leaderboard"}
      </Button>
      {error && (
        <p role="alert" className="text-[14px] text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
