"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewAiEvaluationAction } from "@/lib/actions/ai-reviews";
import { safeAction } from "@/lib/utils/safe-action";
import type { AiEvaluation, AiRating, AiReviewVerdict } from "@/types/ai";

const VERDICTS: Record<AiReviewVerdict, string> = { agree: "I agree", partly: "I agree in part", disagree: "I see it differently" };
const RATINGS: Record<AiRating, string> = { strong: "Strong", developing: "Developing", needs_attention: "Needs attention" };
const select = "min-h-11 rounded-control border border-hairline bg-transparent px-3 text-sm text-ink";

// Mentor: agree, partly agree or disagree with the AI, with a note for the
// student and corrections where needed. The AI's evaluation stays as it was.
export function AiReviewForm({ evaluation }: { evaluation: AiEvaluation }) {
  const router = useRouter();
  const r = evaluation.review;
  const [verdict, setVerdict] = useState<AiReviewVerdict>(r?.verdict ?? "agree");
  const [note, setNote] = useState(r?.note ?? "");
  const [fixes, setFixes] = useState<Record<string, { rating: AiRating | ""; reason: string }>>(() => Object.fromEntries(evaluation.dimensions.map((d) => {
    const o = r?.overrides.find((x) => x.dimension === d.id);
    return [d.id, { rating: o?.rating ?? "", reason: o?.reason ?? "" }];
  })));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setMsg(null);
    const overrides = verdict === "agree" ? [] : Object.entries(fixes).filter(([, f]) => f.rating).map(([dimension, f]) => ({ dimension, rating: f.rating, reason: f.reason }));
    const res = await safeAction(reviewAiEvaluationAction(evaluation.id, verdict, note, overrides));
    setPending(false);
    if (!res.ok) return setMsg({ ok: false, text: res.error?.message ?? "We couldn't save your review. Please try again." });
    setMsg({ ok: true, text: "Review saved. The student can see it." });
    router.refresh();
  }

  return (
    <form onSubmit={save} noValidate className="glass-regular flex flex-col gap-4 rounded-card p-6" aria-labelledby="ai-review-heading">
      <div>
        <h2 id="ai-review-heading" className="text-[18px] font-semibold text-ink">Your review of this AI feedback</h2>
        <p className="text-[13px] text-ink-secondary">The student sees your view next to the AI&apos;s. Where you correct a rating, yours is final, including in their readiness profile. The AI&apos;s original is kept.</p>
      </div>
      <fieldset className="flex flex-wrap gap-4">
        <legend className="sr-only">Do you agree with the AI?</legend>
        {(Object.keys(VERDICTS) as AiReviewVerdict[]).map((v) => (
          <label key={v} className="flex min-h-11 items-center gap-2 text-sm text-ink">
            <input type="radio" name="verdict" checked={verdict === v} onChange={() => setVerdict(v)} disabled={pending} className="size-4 accent-[var(--brand-accent)]" />
            {VERDICTS[v]}
          </label>
        ))}
      </fieldset>
      {verdict !== "agree" && (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium text-ink">Correct the ratings you disagree with</p>
          {evaluation.dimensions.map((d) => (
            <div key={d.id} className="grid gap-2 rounded-control border border-hairline px-4 py-3 sm:grid-cols-[1fr_auto]">
              <span className="text-sm text-ink">
                {d.name} <span className="text-ink-secondary">· AI: {RATINGS[d.rating]}</span>
              </span>
              <select aria-label={`Your rating for ${d.name}`} className={select} value={fixes[d.id]?.rating ?? ""} disabled={pending} onChange={(e) => setFixes((f) => ({ ...f, [d.id]: { ...f[d.id], rating: e.target.value as AiRating | "" } }))}>
                <option value="">Keep the AI&apos;s rating</option>
                {(Object.keys(RATINGS) as AiRating[]).filter((x) => x !== d.rating).map((x) => (
                  <option key={x} value={x}>
                    {RATINGS[x]}
                  </option>
                ))}
              </select>
              {fixes[d.id]?.rating && (
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <Label htmlFor={`fix-${d.id}`}>Why</Label>
                  <Textarea id={`fix-${d.id}`} rows={2} maxLength={500} value={fixes[d.id].reason} disabled={pending} onChange={(e) => setFixes((f) => ({ ...f, [d.id]: { ...f[d.id], reason: e.target.value } }))} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ai-review-note">Note for the student</Label>
        <Textarea id="ai-review-note" rows={3} maxLength={2000} value={note} disabled={pending} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" className="min-h-11" disabled={pending || note.trim().length < 3}>
          {r ? "Update review" : "Save review"}
        </Button>
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-[13px] text-ink" : "text-[13px] text-danger-text"}>
            {msg.text}
          </p>
        )}
      </div>
    </form>
  );
}
