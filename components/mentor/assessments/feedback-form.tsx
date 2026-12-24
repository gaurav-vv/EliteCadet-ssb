"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  RatingFields,
  draftsFrom,
  type RatingDraft,
} from "@/components/mentor/assessments/rating-fields";
import { saveFeedbackAction } from "@/lib/actions/assessments";
import type { FeedbackFieldErrors } from "@/lib/server/assessments/validation";
import type { FeedbackInput } from "@/types/assessments";

type Errors = FeedbackFieldErrors;
type TextKey = Exclude<keyof FeedbackInput, "dimensions">;

// Save a draft review (kept server-side, so it's recoverable) or submit it.
// Submitting is final: the student then sees it and it's locked.
export function FeedbackForm({
  attemptId,
  maxScore,
  category,
  initial,
}: {
  attemptId: string;
  maxScore: number;
  category: string;
  initial: FeedbackInput;
}) {
  const router = useRouter();
  const [values, setValues] = useState<FeedbackInput>(initial);
  const [ratings, setRatings] = useState<RatingDraft[]>(() =>
    draftsFrom(initial.dimensions, category),
  );
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const set = (key: TextKey) => (value: string) =>
    setValues((v) => ({ ...v, [key]: value }));
  const err = (key: TextKey | "dimensions") =>
    errors[key] ? (
      <p role="alert" className="text-[12px] text-(--academy-danger-text)">
        {errors[key]}
      </p>
    ) : null;

  async function save(final: boolean) {
    setPending(true);
    setMessage(null);
    try {
      const result = await saveFeedbackAction(
        attemptId,
        { ...values, dimensions: ratings.filter((r) => r.rating) },
        final,
      );
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setMessage({
          tone: "error",
          text:
            result.error?.message ??
            "We couldn't save your feedback. Please try again.",
        });
        setConfirmOpen(false);
        return;
      }
      setErrors({});
      setConfirmOpen(false);
      setMessage({
        tone: "success",
        text: final
          ? "Review submitted. The student can see it now."
          : "Draft saved. Only staff can see it until you submit.",
      });
      router.refresh();
    } catch {
      setMessage({
        tone: "error",
        text: "We couldn't reach the server. Check your connection and try again.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      noValidate
      className="flex flex-col gap-5 rounded-panel border border-hairline bg-white p-5 sm:p-8"
    >
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow">Your evaluation</p>
        <h2 className="text-[22px] leading-snug font-bold text-ink sm:text-[24px]">
          Score and feedback
        </h2>
      </div>
      {message && (
        <Alert
          variant={message.tone === "error" ? "destructive" : "default"}
          role={message.tone === "error" ? "alert" : "status"}
        >
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}
      <div className="flex max-w-[200px] flex-col gap-1.5">
        <Label htmlFor="f-score">Score (out of {maxScore})</Label>
        <Input
          id="f-score"
          inputMode="decimal"
          className="min-h-11"
          value={values.score}
          onChange={(e) => set("score")(e.target.value)}
          disabled={pending}
          aria-invalid={Boolean(errors.score)}
        />
        {err("score")}
      </div>
      {(["strengths", "improvementAreas", "comments"] as const).map((key) => (
        <div key={key} className="flex flex-col gap-1.5">
          <Label htmlFor={`f-${key}`}>
            {key === "strengths"
              ? "Strengths"
              : key === "improvementAreas"
                ? "Areas to improve"
                : "Comments (optional)"}
          </Label>
          <Textarea
            id={`f-${key}`}
            rows={3}
            value={values[key]}
            onChange={(e) => set(key)(e.target.value)}
            disabled={pending}
            aria-invalid={Boolean(errors[key])}
          />
          {err(key)}
        </div>
      ))}
      <section
        aria-labelledby="ratings-heading"
        className="flex flex-col gap-2"
      >
        <h3 id="ratings-heading" className="text-[16px] font-semibold text-ink">
          Rate the areas this answer shows
        </h3>
        <p className="text-[12px] text-ink-secondary">
          Rate at least one. Your ratings are shown to the student as your
          evaluation and count toward their readiness profile, next to (not
          instead of) AI practice feedback.
        </p>
        {err("dimensions")}
        <RatingFields
          drafts={ratings}
          onChange={setRatings}
          errors={errors.ratings}
          disabled={pending}
        />
      </section>
      <p className="text-[12px] text-ink-secondary">
        Focus on specific, actionable guidance for this answer. Never predict
        SSB selection.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="primary"
          className="border-brand-accent bg-white text-brand-accent"
          onClick={() => save(false)}
          disabled={pending}
        >
          {pending ? "Saving…" : "Save draft"}
        </Button>
        <Dialog
          open={confirmOpen}
          onOpenChange={(o) => !pending && setConfirmOpen(o)}
        >
          <DialogTrigger asChild>
            <Button type="button" size="primary" disabled={pending}>
              Submit review
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-panel sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle>Submit this review?</DialogTitle>
              <DialogDescription>
                The student will see your score and feedback, and it can&apos;t
                be edited afterwards.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                className="min-h-11"
                onClick={() => setConfirmOpen(false)}
                disabled={pending}
              >
                Keep editing
              </Button>
              <Button
                type="button"
                className="min-h-11"
                onClick={() => save(true)}
                disabled={pending}
              >
                {pending ? "Submitting…" : "Submit review"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </form>
  );
}
