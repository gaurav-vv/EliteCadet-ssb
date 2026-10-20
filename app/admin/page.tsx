import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { RoleTag } from "@/components/admin/users/user-tags";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { NextSteps } from "@/components/ui/next-steps";
import { BigStat, PageSection } from "@/components/ui/page-section";
import { adminSteps } from "@/lib/admin/today";
import { getAllRequests } from "@/lib/server/content/requests";
import { listCoursesAdmin } from "@/lib/server/courses/admin";
import { getPlatformOverview } from "@/lib/server/users/service";
import { formatDay } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Home" };

// The super admin's Home (2026-10-20, AGENTS.md §7.0): what waits on the
// platform team, then the platform in numbers and the newest accounts.
export default async function AdminHomePage() {
  const [result, requests, courses] = await Promise.all([getPlatformOverview(), getAllRequests("all"), listCoursesAdmin()]);
  // A failed requests/courses load hides those steps rather than blocking the page.
  const steps = adminSteps(requests.ok ? (requests.data ?? []) : [], courses.ok ? (courses.data ?? []) : []);

  return (
    <div className="flex flex-col gap-6">
      <PageSection
        headingLevel={1}
        eyebrow="Platform"
        title="Home"
        intro={steps.length > 0 ? `${steps.length === 1 ? "One thing waits" : `${steps.length} things wait`} on the platform team, in order.` : undefined}
      >
        <NextSteps steps={steps} doneText="Nothing is waiting on the platform team. Content requests and lessons in review show up here." />
      </PageSection>

      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load the platform totals. Please try again."} />
      ) : (
        <>
          <PageSection
            tone="grey"
            eyebrow="At a glance"
            title="Every account and academy"
            action={
              <Link href="/admin/analytics" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-accent no-underline hover:underline">
                Analytics <ArrowRight aria-hidden="true" size={16} />
              </Link>
            }
          >
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
              <BigStat value={String(result.data.summary.total)} label="Accounts" />
              <BigStat value={String(result.data.summary.students)} label="Students" />
              <BigStat value={String(result.data.summary.mentors)} label="Mentors" />
              <BigStat value={String(result.data.summary.academyAdmins)} label="Academy admins" />
              <BigStat value={String(result.data.summary.academies)} label="Academies" />
              <BigStat value={String(result.data.summary.suspended)} label="Suspended accounts" />
            </div>
          </PageSection>

          <PageSection
            eyebrow="People"
            title="Newest accounts"
            action={
              <Link href="/admin/users" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-accent no-underline hover:underline">
                All users <ArrowRight aria-hidden="true" size={16} />
              </Link>
            }
          >
            <ListPanel>
              {result.data.recent.map((user) => (
                <ListRow key={user.id} href={`/admin/users/${user.id}`}>
                  <div className="min-w-0">
                    <p className="truncate text-sm text-ink">{user.fullName || user.email || "Unnamed account"}</p>
                    <p className="truncate text-[13px] text-ink-secondary">
                      {user.email ?? "No email"} · joined {formatDay(user.createdAt)}
                    </p>
                  </div>
                  <RoleTag role={user.role} />
                </ListRow>
              ))}
            </ListPanel>
          </PageSection>
        </>
      )}
    </div>
  );
}
