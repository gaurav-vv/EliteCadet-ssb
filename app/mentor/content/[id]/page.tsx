import type { Metadata } from "next";
import Link from "next/link";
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
import { Section } from "@/components/mentor/mentee/mentee-sections";
import {
  changeMyContentStatusAction,
  unassignMyContentAction,
} from "@/lib/actions/mentor-content";
import { getMyContentItem } from "@/lib/server/content/mentor-service";
import { formatDay } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Edit content" };

// Only the mentor's own content; anything else is "not found".
export default async function EditMyContentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getMyContentItem(id);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data) {
    return (
      <div className="field-manual flex flex-col gap-5">
        <Link
          href="/mentor/content"
          className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
        >
          ‹ My content
        </Link>
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this content. Please try again."
          }
        />
      </div>
    );
  }
  const { content, assignments, batches } = result.data;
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
      action={changeMyContentStatusAction.bind(null, content.id, to)}
    />
  );
  const shared = new Set(assignments.map((a) => a.batchId));

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <Link
        href="/mentor/content"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ My content
      </Link>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3">
          <p className="eyebrow">My content</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            {content.title}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-[14.5px] text-ink-secondary">
            <ContentStatusTag status={content.status} />
            <CategoryTag category={content.category} />
            {content.templateSourceId && <span>From a template</span>}
            <span>Updated {formatDay(content.updatedAt)}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {content.status === "draft" &&
            status(
              "published",
              "Publish",
              "Publish this content?",
              "Students in the batches you share it with will see it straight away.",
            )}
          {content.status === "published" &&
            status(
              "draft",
              "Unpublish",
              "Move back to draft?",
              "Your students will no longer see it until you publish again.",
            )}
          {content.status !== "archived" &&
            status(
              "archived",
              "Archive",
              "Archive this content?",
              "It's hidden from your students but kept. You can restore it as a draft.",
              true,
            )}
          {content.status === "archived" &&
            status(
              "draft",
              "Restore as draft",
              "Restore this content?",
              "It comes back as a draft.",
            )}
        </div>
      </div>

      <ContentForm content={content} mode="mentor" />

      <Section
        id="file"
        eyebrow="File"
        title="Attach a file"
        sub="PDF, Word, PowerPoint, Excel, PNG, JPG, MP3 or MP4, up to 50 MB. Only people who can see this item can open it."
      >
        <FilePanel bare contentId={content.id} file={content.file} />
      </Section>

      <Section
        id="share"
        eyebrow="Shared with"
        title="Who can see it"
        sub="Only students in these batches see it, once it's published. You can only share with batches you teach."
      >
        <AssignmentPanel
          mode="mentor"
          contentId={content.id}
          academies={[]}
          batches={batches.filter((b) => !shared.has(b.id))}
        />
        {assignments.length > 0 && (
          <ul aria-label="Shared with">
            {assignments.map((a) => (
              <li
                key={a.id}
                className="flex min-h-11 items-center justify-between gap-3 border-t border-(--rule) py-2.5"
              >
                <span className="text-[15.5px] font-semibold text-ink">
                  {a.label}
                </span>
                <ConfirmActionDialog
                  triggerLabel="Remove"
                  triggerAriaLabel={`Stop sharing with ${a.label}`}
                  title="Stop sharing with this batch?"
                  description={`${a.label} will no longer see this content.`}
                  confirmLabel="Remove"
                  destructive
                  action={unassignMyContentAction.bind(null, content.id, a.id)}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
