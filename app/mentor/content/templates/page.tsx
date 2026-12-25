import type { Metadata } from "next";
import Link from "next/link";
import { LayoutTemplate, SearchX } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ContentToolbar } from "@/components/admin/content/content-toolbar";
import { CategoryTabs } from "@/components/content/content-tags";
import { CategoryTag } from "@/components/content/content-tags";
import { CopyTemplateButton } from "@/components/mentor/content/copy-template-button";
import { EmptyState } from "@/components/ui/empty-state";
import { getTemplates } from "@/lib/server/content/mentor-service";
import {
  buildContentQuery,
  hasActiveContentFilters,
  parseContentParams,
} from "@/lib/server/content/validation";
import { CONTENT_DIFFICULTIES, CONTENT_TYPES } from "@/types/content";

export const metadata: Metadata = { title: "Templates" };

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = {
    ...parseContentParams(await searchParams),
    status: "all" as const,
  };
  const result = await getTemplates(params);

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <Link
        href="/mentor/content"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ My content
      </Link>
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">My content</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Starter templates
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Ready-made material from our team. Use one to get an editable copy in
          My content.
        </p>
      </div>
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load templates. Please try again."
          }
        />
      ) : result.data.total === 0 && !hasActiveContentFilters(params) ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<LayoutTemplate aria-hidden="true" size={22} />}
            title="No templates yet"
            description="Our team hasn't published templates yet. You can still write your own or request content."
          />
        </div>
      ) : (
        <section aria-label="Templates" className="flex flex-col gap-4">
          <CategoryTabs
            active={params.category}
            hrefFor={(c) =>
              `/mentor/content/templates${buildContentQuery({ category: c })}`
            }
          />
          <ContentToolbar params={params} showStatus={false} />
          {result.data.total === 0 ? (
            <div className="rounded-panel border border-hairline bg-white">
              <EmptyState
                icon={<SearchX aria-hidden="true" size={22} />}
                title="No templates match your filters"
                description="Try a different search or clear the filters."
              />
            </div>
          ) : (
            <ul
              aria-label="Templates"
              className="rounded-panel border border-hairline bg-white px-4 py-2 sm:px-7 sm:py-3"
            >
              {result.data.rows.map((t, i) => (
                <li
                  key={t.id}
                  className={`flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 ${i > 0 ? "border-t border-(--rule)" : ""}`}
                >
                  <div className="min-w-0">
                    <p className="text-[16px] font-semibold text-ink">
                      {t.title}
                    </p>
                    <p className="text-[13.5px] text-ink-secondary">
                      {CONTENT_TYPES[t.type]} ·{" "}
                      {CONTENT_DIFFICULTIES[t.difficulty]}
                      {t.description ? ` · ${t.description}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <CategoryTag category={t.category} />
                    <CopyTemplateButton templateId={t.id} title={t.title} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
