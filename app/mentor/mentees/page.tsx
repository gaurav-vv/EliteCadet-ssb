import type { Metadata } from "next";
import Link from "next/link";
import { SearchX, Users } from "lucide-react";
import { Pagination } from "@/components/academy/shared/pagination";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { MenteeList } from "@/components/mentor/mentee-list";
import { StudentToolbar } from "@/components/academy/students/student-toolbar";
import { EmptyState } from "@/components/ui/empty-state";
import { getMyMentees } from "@/lib/server/academy-people/service";
import { listEscalations } from "@/lib/server/ai-mentor/service";
import { getMenteeSummaries } from "@/lib/server/progress/service";
import {
  buildStudentQuery,
  hasActiveStudentFilters,
  parseStudentParams,
} from "@/lib/server/academy-people/validation";
import { SectionLinks } from "@/components/ui/section-links";
import { MENTEES_LINKS } from "@/lib/mentor/sections";

export const metadata: Metadata = { title: "Mentees" };

function Head({ subtitle }: { subtitle: string }) {
  return (
    <div className="flex flex-col gap-2.5">
      <p className="eyebrow">Mentees</p>
      <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
        Mentees
      </h1>
      <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
        {subtitle}
      </p>
    </div>
  );
}

// Exactly the students in the batches this mentor is assigned to — scoped on
// the server and by RLS (supabase/migrations/0007_batch_membership.sql).
export default async function MenteesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseStudentParams(await searchParams);
  const [result, questions] = await Promise.all([
    getMyMentees(params),
    listEscalations(),
  ]);
  const open =
    questions.ok && questions.data
      ? questions.data.filter((q) => q.status === "open").length
      : 0;

  if (!result.ok || !result.data) {
    return (
      <div className="field-manual flex flex-col gap-6">
        <Head subtitle="Students in the batches you're assigned to." />
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load your mentees. Please try again."
          }
        />
      </div>
    );
  }

  const { list, batches, independent } = result.data;
  const progress = await getMenteeSummaries(list.rows.map((r) => r.id));
  const subtitle = independent
    ? "Students the platform team has assigned to you."
    : batches.length === 0
      ? "Students in the batches you're assigned to."
      : `Your batches: ${batches.map((b) => b.name).join(", ")}.`;

  return (
    <div className="field-manual flex flex-col gap-6 pb-10">
      <Head subtitle={subtitle} />
      <SectionLinks
        label="Mentees"
        links={MENTEES_LINKS}
        current="/mentor/mentees"
        badges={{ "/mentor/questions": open }}
      />

      {!independent && batches.length === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<Users aria-hidden="true" size={22} />}
            title="You're not on a batch yet"
            description="Your academy admin assigns mentors to batches; their students will appear here."
          />
        </div>
      ) : list.total === 0 && !hasActiveStudentFilters(params) && independent ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<Users aria-hidden="true" size={22} />}
            title="No students assigned yet"
            description="When the platform team assigns students to you, they appear here."
          />
        </div>
      ) : list.total === 0 && !hasActiveStudentFilters(params) ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<Users aria-hidden="true" size={22} />}
            title="No students in your batches yet"
            description="Students your academy admin adds to your batches will appear here."
          />
        </div>
      ) : (
        <section aria-label="Mentee list" className="flex flex-col gap-4">
          <StudentToolbar
            params={params}
            batches={batches}
            searchLabel="Search mentees by name or email"
          />
          <div className="md:rounded-panel md:border md:border-hairline md:bg-white md:p-6">
            {list.total === 0 ? (
              <EmptyState
                icon={<SearchX aria-hidden="true" size={22} />}
                title="No mentees match your filters"
                description="Try a different search or clear the filters."
                action={
                  <Link
                    href="/mentor/mentees"
                    className="text-[13px] font-medium text-brand-accent hover:underline"
                  >
                    Clear filters
                  </Link>
                }
              />
            ) : (
              <MenteeList rows={list.rows} progress={progress} />
            )}
            <Pagination
              page={list.page}
              pageCount={list.pageCount}
              pageSize={list.pageSize}
              total={list.total}
              buildHref={(page) =>
                `/mentor/mentees${buildStudentQuery({ ...params, page })}`
              }
              noun={{ one: "mentee", many: "mentees" }}
            />
          </div>
        </section>
      )}
    </div>
  );
}
