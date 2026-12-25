import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { DocumentForm } from "@/components/academy/documents/document-form";
import { ContentStatusTag } from "@/components/content/content-tags";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { FilePanel } from "@/components/content/file-panel";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { changeAcademyDocumentStatusAction } from "@/lib/actions/academy-documents";
import { getAcademyDocument } from "@/lib/server/content/academy-service";

export const metadata: Metadata = { title: "Document" };

export default async function AcademyDocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getAcademyDocument(id);
  if (!result.ok && result.error?.code === "not_found") notFound();
  const back = (
    <Link
      href="/academy/documents"
      className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
    >
      ‹ Documents
    </Link>
  );
  if (!result.ok || !result.data) {
    return (
      <div className="field-manual flex flex-col gap-5">
        {back}
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this document. Please try again."
          }
        />
      </div>
    );
  }
  const d = result.data;
  const status = (
    to: string,
    label: string,
    title: string,
    description: string,
    destructive = false,
  ) => (
    <ConfirmActionDialog
      triggerLabel={label}
      title={title}
      description={description}
      confirmLabel={label}
      destructive={destructive}
      action={changeAcademyDocumentStatusAction.bind(null, d.id, to)}
    />
  );
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      {back}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3">
          <p className="eyebrow">Documents</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            {d.title}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-[14.5px] text-ink-secondary">
            <ContentStatusTag status={d.status} />
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {d.status === "draft" &&
            status(
              "published",
              "Publish",
              "Publish this document?",
              "Your academy's students and mentors can open it straight away.",
            )}
          {d.status === "published" &&
            status(
              "draft",
              "Unpublish",
              "Move back to draft?",
              "Nobody else can open it until you publish again.",
            )}
          {d.status !== "archived" &&
            status(
              "archived",
              "Archive",
              "Archive this document?",
              "It's hidden from everyone, file included, but kept.",
              true,
            )}
          {d.status === "archived" &&
            status(
              "draft",
              "Restore as draft",
              "Restore this document?",
              "It comes back as a draft.",
            )}
        </div>
      </div>
      <Section
        id="file"
        eyebrow="File"
        title="Attach a file"
        sub="PDF, Word, PowerPoint, Excel, PNG, JPG, MP3 or MP4, up to 50 MB. Only people who can see this item can open it."
      >
        <FilePanel bare contentId={d.id} file={d.file} />
      </Section>
      <Section id="details" eyebrow="Details" title="Edit details">
        <DocumentForm doc={d} fieldManual />
      </Section>
    </div>
  );
}
