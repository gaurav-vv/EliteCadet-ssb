import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ClipboardList } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { BriefingFactsView, BriefingSummaryView } from "@/components/briefing/briefing-view";
import { PrepareBriefing } from "@/components/briefing/prepare-briefing";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { EmptyState } from "@/components/ui/empty-state";
import { getBriefing } from "@/lib/server/briefing/service";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Briefing" };

export default async function BriefingPage({ params }: { params: Promise<{ id: string; studentId: string }> }) {
  const { id, studentId } = await params;
  const result = await getBriefing(id, studentId);
  if (!result.ok && result.error?.code === "not_found") notFound();
  const back = (
    <Link href={`/mentor/sessions/${id}`} className="inline-flex w-fit items-center gap-1 text-[13px] text-ink-secondary no-underline hover:text-ink">
      <ChevronLeft aria-hidden="true" size={16} />
      Session
    </Link>
  );
  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-6">
        {back}
        <RetryErrorState message={result.error?.message ?? "We couldn't load the briefing. Please try again."} />
      </div>
    );
  }
  const { student, briefing } = result.data;
  return (
    <div className="flex flex-col gap-6 pb-10">
      {back}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold text-ink">Briefing: {student.name}</h1>
          {briefing && <p className="text-[13px] text-ink-secondary">Gathered {formatIstDay(briefing.createdAt)} · only you can see this</p>}
        </div>
        {briefing && briefing.status !== "preparing" && <PrepareBriefing sessionId={id} studentId={studentId} label="Prepare again" variant="outline" />}
      </div>
      {!briefing ? (
        <div className="glass-regular rounded-card">
          <EmptyState icon={<ClipboardList aria-hidden="true" size={20} />} title="No briefing yet" description="Gather this student's recent reviews, practice and activity, with a short AI summary." action={<PrepareBriefing sessionId={id} studentId={studentId} />} />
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
