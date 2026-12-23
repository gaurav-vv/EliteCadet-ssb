import { Button } from "@/components/ui/button";

interface ResumeTestCardProps {
  /** "running": the test was left part-way; "finished": answers were never sent. */
  status: "running" | "finished";
  /** How many items were answered, for tests with several items. */
  answered?: number;
  total?: number;
  /** What is being resumed, lower case. Defaults to "test". */
  noun?: string;
  onResume: () => void;
  onDiscard: () => void;
}

// Shown on a timed test's start screen when this device has an unfinished
// run (audit item 4). The warm border marks it as the thing to do first
// (AGENTS.md §7.0); time kept running while the student was away.
export function ResumeTestCard({ status, answered, total, noun = "test", onResume, onDiscard }: ResumeTestCardProps) {
  const finished = status === "finished";
  return (
    <section aria-labelledby="resume-test" className="flex flex-col gap-3 rounded-card border border-(--accent-warm) bg-(--accent-warm-bg) p-5">
      <p className="eyebrow" data-tone="warm">
        Do this first
      </p>
      <h2 id="resume-test" className="text-[20px] font-semibold text-ink">
        {finished ? "Your answers haven't been sent yet" : `You have a ${noun} in progress`}
      </h2>
      <p className="text-sm text-ink-secondary">
        {finished
          ? `${total !== undefined ? `Your ${answered ?? 0} of ${total} answers are` : "Your work is"} saved on this device. Send ${total !== undefined ? "them" : "it"} to see your results.`
          : `${total !== undefined ? `You answered ${answered ?? 0} of ${total} before you left` : "Your work so far is saved on this device"}. The timer kept running while you were away, so pick up now.`}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-11" onClick={onResume}>
          {finished ? "Send my answers" : `Resume ${noun}`}
        </Button>
        <Button type="button" variant="outline" className="min-h-11" onClick={onDiscard}>
          Start again
        </Button>
      </div>
    </section>
  );
}
