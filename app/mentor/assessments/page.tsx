import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { SetAssessmentsList } from "@/components/mentor/assessments/assessment-lists";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getMentorAssessments } from "@/lib/server/assessments/service";
import { SectionLinks } from "@/components/ui/section-links";
import { ASSESSMENTS_LINKS } from "@/lib/mentor/sections";

export const metadata: Metadata = { title: "Assessments" };

export default async function MentorAssessmentsPage() {
  const result = await getMentorAssessments();
  return (
    <div className="field-manual flex flex-col gap-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2.5">
          <p className="eyebrow">Assessments</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            Set assessments
          </h1>
          <p className="max-w-[620px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
            Written assessments for your batches. Students&apos; answers go to
            Review submissions.
          </p>
        </div>
        <Button asChild size="primary" className="w-full no-underline sm:w-fit">
          <Link href="/mentor/assessments/new">New assessment</Link>
        </Button>
      </div>
      <SectionLinks
        label="Assessments"
        links={ASSESSMENTS_LINKS}
        current="/mentor/assessments"
      />
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load assessments. Please try again."
          }
        />
      ) : result.data.length === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<ClipboardCheck aria-hidden="true" size={22} />}
            title="No assessments yet"
            description="Create one for a batch you teach. It stays a draft until you open it."
          />
        </div>
      ) : (
        <div className="md:rounded-panel md:border md:border-hairline md:bg-white md:p-6">
          <SetAssessmentsList rows={result.data} />
        </div>
      )}
    </div>
  );
}
