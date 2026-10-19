import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { DocumentForm } from "@/components/academy/documents/document-form";
import { ContentStatusTag } from "@/components/content/content-tags";
import { FilePanel } from "@/components/content/file-panel";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { changeAcademyDocumentStatusAction } from "@/lib/actions/academy-documents";
import { getAcademyDocument } from "@/lib/server/content/academy-service";

export const metadata: Metadata = { title: "Document" };

export default async function AcademyDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getAcademyDocument(id);
  if (!result.ok && result.error?.code === "not_found") notFound();
  const back = (
    <Link href="/academy/documents" className="inline-flex w-fit items-center gap-1 text-[13px] text-ink-secondary no-underline hover:text-ink">
      <ChevronLeft aria-hidden="true" size={16} />
      Documents
    </Link>
  );
  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-6">
        {back}
        <RetryErrorState message={result.error?.message ?? "We couldn't load this document. Please try again."} />
      </div>
    );
  }
  const d = result.data;
  const status = (to: string, label: string, title: string, description: string, destructive = false) => (
    <ConfirmActionDialog triggerLabel={label} title={title} description={description} confirmLabel={label} destructive={destructive} action={changeAcademyDocumentStatusAction.bind(null, d.id, to)} />
  );
  return (
    <div className="flex flex-col gap-6 pb-10">
      {back}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-[28px] font-bold text-ink">{d.title}</h1>
          <ContentStatusTag status={d.status} />
        </div>
        <div className="flex flex-wrap gap-3">
          {d.status === "draft" && status("published", "Publish", "Publish this document?", "Your academy's students and mentors can open it straight away.")}
          {d.status === "published" && status("draft", "Unpublish", "Move back to draft?", "Nobody else can open it until you publish again.")}
          {d.status !== "archived" && status("archived", "Archive", "Archive this document?", "It's hidden from everyone, file included, but kept.", true)}
          {d.status === "archived" && status("draft", "Restore as draft", "Restore this document?", "It comes back as a draft.")}
        </div>
      </div>
      <FilePanel contentId={d.id} file={d.file} />
      <section className="glass-regular rounded-card p-6">
        <DocumentForm doc={d} />
      </section>
    </div>
  );
}
