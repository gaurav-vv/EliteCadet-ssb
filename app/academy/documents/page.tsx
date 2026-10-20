import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { DocumentForm } from "@/components/academy/documents/document-form";
import { ContentStatusTag } from "@/components/content/content-tags";
import { EmptyState } from "@/components/ui/empty-state";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { PageHeader } from "@/components/ui/page-header";
import { listAcademyDocuments } from "@/lib/server/content/academy-service";
import { formatBytes } from "@/lib/server/content/files";
import { formatDay } from "@/lib/utils/format-date";
import { SectionLinks } from "@/components/ui/section-links";
import { CONTENT_LINKS } from "@/lib/academy/sections";

export const metadata: Metadata = { title: "Documents" };

// Academy-wide documents (T093): timetables, rules, reading lists. Only this
// academy's students and mentors can see them.
export default async function AcademyDocumentsPage() {
  const result = await listAcademyDocuments();
  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader eyebrow="Content" title="Documents" subtitle="Files for your academy's students and mentors. Only your academy can open them." />
      <SectionLinks label="Content" links={CONTENT_LINKS} current="/academy/documents" />
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load your documents. Please try again."} />
      ) : result.data.length === 0 ? (
        <div className="glass-regular rounded-card">
          <EmptyState icon={<FileText aria-hidden="true" size={22} />} title="No documents yet" description="Create one below and upload its file." />
        </div>
      ) : (
        <ListPanel>
          {result.data.map((d) => (
            <ListRow key={d.id} href={`/academy/documents/${d.id}`}>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm text-ink">{d.title}</span>
                <span className="truncate text-[13px] text-ink-secondary">
                  {d.file ? `${d.file.name} · ${formatBytes(d.file.size)}` : "No file yet"} · Updated {formatDay(d.updatedAt)}
                </span>
              </span>
              <ContentStatusTag status={d.status} />
            </ListRow>
          ))}
        </ListPanel>
      )}
      <section aria-labelledby="new-doc" className="glass-regular flex flex-col gap-4 rounded-card p-6">
        <h2 id="new-doc" className="text-[18px] font-semibold text-ink">New document</h2>
        <DocumentForm />
      </section>
    </div>
  );
}
