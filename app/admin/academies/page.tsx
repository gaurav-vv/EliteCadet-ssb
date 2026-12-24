import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/academy/shared/pagination";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AcademyFormDialog } from "@/components/admin/academies/academy-form-dialog";
import { AcademyToolbar } from "@/components/admin/academies/academy-toolbar";
import { PageTitle, StatusDot } from "@/components/admin/people/people-parts";
import { SectionLinks } from "@/components/ui/section-links";
import { PEOPLE_LINKS } from "@/lib/admin/sections";
import { getAcademyList } from "@/lib/server/academies/service";
import {
  buildAcademyListQuery,
  hasActiveAcademyFilters,
  parseAcademyListParams,
} from "@/lib/server/academies/validation";

export const metadata: Metadata = { title: "Academies" };

const COLS = "sm:grid-cols-[2.6fr_1fr_.7fr_.7fr_.8fr]";

export default async function AcademiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseAcademyListParams(await searchParams);
  const result = await getAcademyList(params);

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <PageTitle
        eyebrow="People"
        title="Academies"
        sub="Every academy on the platform, its status and its members."
        action={<AcademyFormDialog />}
      />
      <SectionLinks
        label="People"
        links={PEOPLE_LINKS}
        current="/admin/academies"
      />

      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load academies. Please try again."
          }
        />
      ) : result.data.total === 0 && !hasActiveAcademyFilters(params) ? (
        <div className="rounded-panel border border-hairline bg-white px-6 py-10 text-center">
          <p className="text-[18px] font-bold text-ink">No academies yet</p>
          <p className="mt-1 text-[15px] text-ink-secondary">
            Create the first academy, then add its admins, mentors and students.
          </p>
        </div>
      ) : (
        <section aria-label="Academy list" className="flex flex-col gap-4">
          <AcademyToolbar params={params} />
          {result.data.total === 0 ? (
            <div className="rounded-panel border border-hairline bg-white px-6 py-10 text-center">
              <p className="text-[18px] font-bold text-ink">
                No academies match your filters
              </p>
              <p className="mt-1 text-[15px] text-ink-secondary">
                Try a different search or clear the filters.
              </p>
              <Link
                href="/admin/academies"
                className="mt-3 inline-flex min-h-11 items-center text-[15px] font-semibold text-brand-accent"
              >
                Clear filters
              </Link>
            </div>
          ) : (
            <div className="rounded-panel border border-hairline bg-white px-4 py-3 sm:px-7 sm:py-5">
              <div
                className={`label-muted hidden gap-4 px-2 pb-3 sm:grid ${COLS}`}
              >
                <span>Academy</span>
                <span>Status</span>
                <span>Admins</span>
                <span>Mentors</span>
                <span>Students</span>
              </div>
              <ul>
                {result.data.rows.map((a) => (
                  <li
                    key={a.id}
                    className="border-t border-(--rule) first:border-t-0 sm:first:border-t"
                  >
                    <Link
                      href={`/admin/academies/${a.id}`}
                      className={`grid gap-1.5 px-2 py-4 no-underline hover:bg-(--tint-selected) sm:items-center sm:gap-4 ${COLS}`}
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-[16px] font-bold text-ink">
                          {a.name}
                        </span>
                        <span className="truncate text-[13.5px] text-ink-secondary">
                          {a.contactEmail ?? "No contact email"}
                        </span>
                      </span>
                      <StatusDot active={a.status === "active"} />
                      <span className="text-[15px] text-ink">
                        <span className="text-ink-secondary sm:hidden">
                          Admins{" "}
                        </span>
                        {a.counts.admins}
                      </span>
                      <span className="text-[15px] text-ink">
                        <span className="text-ink-secondary sm:hidden">
                          Mentors{" "}
                        </span>
                        {a.counts.mentors}
                      </span>
                      <span className="text-[15px] text-ink">
                        <span className="text-ink-secondary sm:hidden">
                          Students{" "}
                        </span>
                        {a.counts.students}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Pagination
                page={result.data.page}
                pageCount={result.data.pageCount}
                pageSize={result.data.pageSize}
                total={result.data.total}
                buildHref={(page) =>
                  `/admin/academies${buildAcademyListQuery({ ...params, page })}`
                }
                noun={{ one: "academy", many: "academies" }}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
