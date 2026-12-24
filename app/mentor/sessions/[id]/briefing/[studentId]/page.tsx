import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import {
  BriefingFactsView,
  BriefingSummaryView,
} from "@/components/briefing/briefing-view";
import { PrepareBriefing } from "@/components/briefing/prepare-briefing";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { EmptyState } from "@/components/ui/empty-state";
import { getBriefing } from "@/lib/server/briefing/service";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Briefing" };

export default async function BriefingPage({
  params,
}: {
  params: Promise<{ id: string; studentId: string }>;
}) {
  const { id, studentId } = await params;
  const result = await getBriefing(id, studentId);
  if (!result.ok && result.error?.code === "not_found") notFound();
  const back = (
    <Link
      href={`/mentor/sessions/${id}`}
      className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
    >
      ‹ Session
    </Link>
  );
  if (!result.ok || !result.data) {
    return (
      <div className="field-manual flex flex-col gap-5">
        {back}
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load the briefing. Please try again."
          }
        />
      </div>
    );
  }
  const { student, briefing } = result.data;
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      {back}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2.5">
          <p className="eyebrow">Session briefing</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            Briefing: {student.name}
          </h1>
          {briefing && (
            <p className="text-[14.5px] text-ink-secondary">
              Gathered {formatIstDay(briefing.createdAt)} · only you can see
              this
            </p>
          )}
        </div>
        {briefing && briefing.status !== "preparing" && (
          <PrepareBriefing
            sessionId={id}
            studentId={studentId}
            label="Prepare again"
            variant="outline"
          />
        )}
      </div>
      {!briefing ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<ClipboardList aria-hidden="true" size={20} />}
            title="No briefing yet"
            description="Gather this student's recent reviews, practice and activity, with a short AI summary."
            action={<PrepareBriefing sessionId={id} studentId={studentId} />}
          />
        </div>
      ) : (
        <>
          <PendingRefresh active={briefing.status === "preparing"} />
          <BriefingSummaryView briefing={briefing} />
          <BriefingFactsView facts={briefing.facts} />
        </>
      )}
    </div>
  );
}
