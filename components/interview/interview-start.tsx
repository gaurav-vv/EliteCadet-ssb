"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { startInterviewAction } from "@/lib/actions/interview";
import { readPiq } from "@/lib/student/piq-storage";
import type { PiqInput } from "@/lib/practice/piq-questions";
import type { InterviewMode, InterviewTopic } from "@/types/interview";
import { safeAction } from "@/lib/utils/safe-action";
import "@/styles/t123-gto-interview.css";

const MODES: { value: InterviewMode; title: string; meta: string; detail: string; start: string }[] = [
  { value: "guided", title: "Guided", meta: "5 questions · own pace", detail: "Shows the reason behind each follow-up.", start: "guided interview" },
  { value: "topic", title: "One topic", meta: "5 questions · own pace", detail: "Stays on a topic you choose.", start: "topic interview" },
  { value: "mock", title: "Mock interview", meta: "8 questions · 2 min each", detail: "No hints, timed, like the real thing.", start: "mock interview" },
];

export function InterviewStart({ topics }: { topics: InterviewTopic[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<InterviewMode>("guided");
  const [topic, setTopic] = useState(topics[0]?.slug ?? "");
  const [piq, setPiq] = useState<PiqInput | null>(null);
  const [usePiq, setUsePiq] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    // The PIQ lives on this device only; it's sent only if the student ticks the box.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe localStorage read
    setPiq(readPiq());
  }, []);

  async function start() {
    setPending(true);
    setError(null);
    const result = await safeAction(startInterviewAction(mode, mode === "topic" ? topic : null, usePiq ? piq : null));
    if (result.ok && result.data) router.push(`/student/practice/interview/ai/${result.data.id}`);
    else {
      setPending(false);
      setError(result.error?.message ?? "We couldn't start the interview. Please try again.");
    }
  }

  const hasPiq = piq !== null && Object.values(piq).some((v) => typeof v === "string" && v.trim());
  const chosen = MODES.find((m) => m.value === mode) ?? MODES[0];
  return (
    <div className="flex flex-col gap-5 sm:gap-[22px]">
      <fieldset className="grid gap-3 md:grid-cols-3 md:gap-3.5">
        <legend className="sr-only">Kind of interview</legend>
        {MODES.map((m) => (
          <label key={m.value} data-selected={mode === m.value} className="gi-choice flex-col gap-2.5 p-4 sm:p-[18px]">
            <span className="flex items-center gap-2.5">
              <input type="radio" name="mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} className="size-5 shrink-0" />
              <span className="gi-choice-title text-[16px]">{m.title}</span>
            </span>
            <span className="label-muted">{m.meta}</span>
            <span className="text-[14px] leading-normal text-ink-secondary">{m.detail}</span>
          </label>
        ))}
      </fieldset>
      {mode === "topic" && (
        <div className="flex max-w-sm flex-col gap-2">
          <Label htmlFor="interview-topic" className="text-[15px] font-semibold text-ink">
            Topic
          </Label>
          <Select value={topic} onValueChange={setTopic}>
            <SelectTrigger id="interview-topic" className="gi-input min-h-11">
              <SelectValue placeholder="Choose a topic" />
            </SelectTrigger>
            <SelectContent>
              {topics.map((t) => (
                <SelectItem key={t.slug} value={t.slug}>
                  {t.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {hasPiq && (
        <label data-selected={usePiq} className="gi-choice min-h-11 items-start gap-3 px-4 py-3.5 text-[15px] leading-normal">
          <input type="checkbox" checked={usePiq} onChange={(e) => setUsePiq(e.target.checked)} className="mt-0.5 size-5 shrink-0" />
          <span>
            Use my PIQ details so questions can draw on them <span className="text-ink-secondary">(shared with this interview only)</span>
          </span>
        </label>
      )}
      {error && (
        <p role="alert" className="text-[13px] text-danger-text">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-3 border-t border-(--rule) pt-5 sm:flex-row sm:items-center sm:gap-4 sm:pt-[22px]">
        <Button type="button" size="primary" onClick={start} disabled={pending || (mode === "topic" && !topic)} className="w-full sm:w-fit">
          {pending ? "Starting…" : `Start ${chosen.start}`}
          {!pending && <ArrowRight aria-hidden="true" size={16} />}
        </Button>
        <span className="text-[14px] text-ink-secondary">AI-assisted feedback comes when you finish.</span>
      </div>
    </div>
  );
}
