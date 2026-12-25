import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { DocumentForm } from "@/components/academy/documents/document-form";
import { ContentStatusTag } from "@/components/content/content-tags";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { SectionLinks } from "@/components/ui/section-links";
import { CONTENT_LINKS } from "@/lib/academy/sections";
import { listAcademyDocuments } from "@/lib/server/content/academy-service";
import { formatBytes } from "@/lib/server/content/files";
import { formatDay } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Documents" };

// Academy-wide documents (T093): timetables, rules, reading lists. Only this
// academy's students and mentors can see them.
export default async function AcademyDocumentsPage() {
  const result = await listAcademyDocuments();
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Content</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Documents
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Files for your academy&apos;s students and mentors. Only your academy
          can open them.
        </p>
      </div>
      <SectionLinks
        label="Content"
        links={CONTENT_LINKS}
        current="/academy/documents"
      />
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load your documents. Please try again."
          }
        />
      ) : result.data.length === 0 ? (
        <section className="rounded-panel border border-hairline bg-white px-6 py-10 text-center">
          <p className="text-[18px] font-bold text-ink">No documents yet</p>
          <p className="mt-1 text-[15px] text-ink-secondary">
            Create one below and upload its file.
          </p>
        </section>
      ) : (
        <Section id="files" eyebrow="Files" title="Your documents">
          <ul>
            {result.data.map((d) => (
              <li
                key={d.id}
                className="border-t border-(--rule) first:border-t-0"
              >
                <Link
                  href={`/academy/documents/${d.id}`}
                  className="flex min-h-11 flex-col justify-between gap-2 py-4 no-underline hover:bg-(--tint-selected) sm:flex-row sm:items-center sm:gap-4"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="text-[16.5px] font-bold text-ink">
                      {d.title}
                    </span>
                    <span className="text-[14px] text-ink-secondary">
                      {d.file
                        ? `${d.file.name} · ${formatBytes(d.file.size)}`
                        : "No file yet"}{" "}
                      · Updated {formatDay(d.updatedAt)}
                    </span>
                  </span>
                  <span className="flex items-center gap-5">
                    <ContentStatusTag status={d.status} />
                    <span className="text-[15px] font-semibold text-brand-accent">
                      Open →
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section
        id="new-doc"
        eyebrow="New"
        title="New document"
        sub="Create it, then upload its file."
      >
        <DocumentForm fieldManual />
      </Section>
    </div>
  );
}
