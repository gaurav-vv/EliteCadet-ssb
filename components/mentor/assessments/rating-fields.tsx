"use client";

import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  MENTOR_DIMENSIONS,
  MENTOR_RATING_LEVELS,
  type MentorDimension,
  type MentorRating,
  type MentorRatingLevel,
} from "@/types/assessments";

export type RatingDraft = {
  dimension: MentorDimension;
  rating: MentorRatingLevel | "";
  evidence: string;
  recommendation: string;
};

// Readiness areas a review can touch; the assessment's own area first.
export function orderedDimensions(category: string): MentorDimension[] {
  const all = Object.keys(MENTOR_DIMENSIONS) as MentorDimension[];
  const first = all.find((d) => d === category);
  return first ? [first, ...all.filter((d) => d !== first)] : all;
}

export function draftsFrom(
  saved: MentorRating[],
  category: string,
): RatingDraft[] {
  return orderedDimensions(category).map((d) => {
    const r = saved.find((x) => x.dimension === d);
    return r
      ? { ...r }
      : { dimension: d, rating: "", evidence: "", recommendation: "" };
  });
}

// Per area: rating → what you saw → what to do next. Areas left unrated are skipped.
export function RatingFields({
  drafts,
  onChange,
  errors,
  disabled,
}: {
  drafts: RatingDraft[];
  onChange: (next: RatingDraft[]) => void;
  errors?: Partial<Record<MentorDimension, string>>;
  disabled?: boolean;
}) {
  const update = (i: number, patch: Partial<RatingDraft>) =>
    onChange(drafts.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  return (
    <div className="flex flex-col gap-3">
      {drafts.map((d, i) => {
        const meta = MENTOR_DIMENSIONS[d.dimension];
        const id = `r-${d.dimension}`;
        return (
          <fieldset
            key={d.dimension}
            className="flex flex-col gap-3 rounded-card border border-hairline px-4 py-4"
            aria-describedby={errors?.[d.dimension] ? `${id}-err` : undefined}
          >
            <legend className="px-1 text-sm font-semibold text-ink">
              {meta.name}
            </legend>
            <p className="-mt-2 text-[12px] text-ink-secondary">{meta.hint}</p>
            <div
              className="flex flex-wrap gap-x-4 gap-y-1"
              role="radiogroup"
              aria-label={`${meta.name} rating`}
            >
              {(
                ["", ...Object.keys(MENTOR_RATING_LEVELS)] as (
                  MentorRatingLevel | ""
                )[]
              ).map((lvl) => (
                <label
                  key={lvl || "none"}
                  className="flex min-h-11 items-center gap-2 text-sm text-ink"
                >
                  <input
                    type="radio"
                    name={id}
                    checked={d.rating === lvl}
                    onChange={() =>
                      update(
                        i,
                        lvl
                          ? { rating: lvl }
                          : { rating: "", evidence: "", recommendation: "" },
                      )
                    }
                    disabled={disabled}
                    className="size-4 accent-[var(--brand-accent)]"
                  />
                  {lvl ? MENTOR_RATING_LEVELS[lvl] : "Not rated"}
                </label>
              ))}
            </div>
            {d.rating && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${id}-ev`}>What you saw</Label>
                  <Textarea
                    id={`${id}-ev`}
                    rows={2}
                    value={d.evidence}
                    onChange={(e) => update(i, { evidence: e.target.value })}
                    disabled={disabled}
                    placeholder="A specific moment from this answer"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${id}-rec`}>Recommendation</Label>
                  <Textarea
                    id={`${id}-rec`}
                    rows={2}
                    value={d.recommendation}
                    onChange={(e) =>
                      update(i, { recommendation: e.target.value })
                    }
                    disabled={disabled}
                    placeholder="One thing to practise next"
                  />
                </div>
              </div>
            )}
            {errors?.[d.dimension] && (
              <p
                id={`${id}-err`}
                role="alert"
                className="text-[12px] text-(--academy-danger-text)"
              >
                {errors[d.dimension]}
              </p>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
