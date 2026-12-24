import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AssessmentForm } from "@/components/mentor/assessments/assessment-form";
import { getActor } from "@/lib/server/auth/guard";
import { findMyBatchIds } from "@/lib/server/academy-people/repository";

export const metadata: Metadata = { title: "New assessment" };

export default async function NewAssessmentPage() {
  const actor = await getActor();
  const batches = actor
    ? await findMyBatchIds(actor.id)
    : { data: null, error: { code: "unauthorized" } };
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <Link
        href="/mentor/assessments"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ Assessments
      </Link>
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Assessments</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          New assessment
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Saved as a draft. Open it when your students should answer.
        </p>
      </div>
      {batches.error || !batches.data ? (
        <RetryErrorState message="We couldn't load your batches. Please try again." />
      ) : (
        <AssessmentForm batches={batches.data} />
      )}
    </div>
  );
}
