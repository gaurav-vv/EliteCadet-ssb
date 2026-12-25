import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AssignmentPanel } from "@/components/admin/content/assignment-panel";
import { ContentForm } from "@/components/admin/content/content-form";
import { FilePanel } from "@/components/content/file-panel";
import {
  CategoryTag,
  ContentStatusTag,
} from "@/components/content/content-tags";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { BackLink } from "@/components/admin/people/people-parts";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import {
  changeContentStatusAction,
  removeContentAssignmentAction,
} from "@/lib/actions/content";
import { getAcademyOptions } from "@/lib/server/academies/service";
import {
  getAssignmentTargets,
  getContentForEdit,
} from "@/lib/server/content/service";
import { formatDay } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Edit content" };

export default async function EditContentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [result, academies, targets] = await Promise.all([
    getContentForEdit(id),
    getAcademyOptions(),
    getAssignmentTargets(),
  ]);
  if (!result.ok && result.error?.code === "not_found") notFound();

  if (!result.ok || !result.data) {
    return (
      <div className="field-manual flex flex-col gap-5">
        <BackLink href="/admin/content">Library</BackLink>
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this content. Please try again."
          }
        />
      </div>
    );
  }

  const { content, assignments } = result.data;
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
      action={changeContentStatusAction.bind(null, content.id, to)}
    />
  );

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <BackLink href="/admin/content">Library</BackLink>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3">
          <p className="eyebrow">Library</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            {content.title}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-[14.5px] text-ink-secondary">
            <ContentStatusTag status={content.status} />
            <CategoryTag category={content.category} />
            <span>Updated {formatDay(content.updatedAt)}</span>
            {content.publishedAt && (
              <span>· Published {formatDay(content.publishedAt)}</span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {content.status === "draft" &&
            status(
              "published",
              "Publish",
              "Publish this content?",
              "It becomes visible to its audience straight away.",
            )}
          {content.status === "published" &&
            status(
              "draft",
              "Unpublish",
              "Move back to draft?",
              "Readers will no longer see it until you publish again.",
            )}
          {content.status !== "archived" &&
            status(
              "archived",
              "Archive",
              "Archive this content?",
              "It's hidden from everyone but kept. You can restore it as a draft.",
              true,
            )}
          {content.status === "archived" &&
            status(
              "draft",
              "Restore as draft",
              "Restore this content?",
              "It comes back as a draft, not visible until published.",
            )}
        </div>
      </div>

      <ContentForm content={content} />

      <Section
        id="file"
        eyebrow="File"
        title="Attach a file"
        sub="PDF, Word, PowerPoint, Excel, PNG, JPG, MP3 or MP4, up to 50 MB."
      >
        <FilePanel bare contentId={content.id} file={content.file} canRemove />
      </Section>

      <Section
        id="assign"
        eyebrow="Assignments"
        title="Who gets it"
        sub={
          content.visibility === "everyone"
            ? "Visible to everyone in its audience, so assignments aren't needed. Switch “Who can see it” to “Assigned” to limit it."
            : "Only these academies and batches can see it."
        }
      >
        <AssignmentPanel
          contentId={content.id}
          academies={academies.data ?? []}
          batches={targets.data?.batches ?? []}
        />
        {assignments.length > 0 && (
          <ul>
            {assignments.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-3 border-t border-(--rule) py-3"
              >
                <span className="text-[15.5px] text-ink">{a.label}</span>
                <ConfirmActionDialog
                  triggerLabel="Remove"
                  triggerAriaLabel={`Remove assignment ${a.label}`}
                  title="Remove assignment?"
                  description={`${a.label} will no longer receive this content (if it's assigned-only).`}
                  confirmLabel="Remove"
                  destructive
                  action={removeContentAssignmentAction.bind(
                    null,
                    content.id,
                    a.id,
                  )}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
