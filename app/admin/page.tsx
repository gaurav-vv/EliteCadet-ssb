import type { Metadata } from "next";
import { IntentPrefetchLink as Link } from "@/components/ui/intent-prefetch-link";
import { ArrowRight } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { Button } from "@/components/ui/button";
import { BigStat } from "@/components/ui/page-section";
import { StepCircle } from "@/components/ui/step-circle";
import { adminSteps } from "@/lib/admin/today";
import { getAllRequests } from "@/lib/server/content/requests";
import { listCoursesAdmin } from "@/lib/server/courses/admin";
import { getPlatformOverview } from "@/lib/server/users/service";
import { formatDay } from "@/lib/utils/format-date";
import { ROLE_LABELS } from "@/types/auth";

export const metadata: Metadata = { title: "Home" };

const outline =
  "w-full border-brand-accent bg-white text-brand-accent no-underline hover:bg-(--tint-selected) hover:text-brand-accent sm:w-fit sm:shrink-0";
const more =
  "inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-brand-accent no-underline hover:underline";

function actionFor(href: string) {
  if (href.includes("content-requests")) return "Open requests";
  if (href.includes("courses")) return "Open courses";
  return "Open";
}

// The super admin's Home (Field Manual, T123): what waits on the platform team, then the platform in numbers
// and the newest accounts.
export default async function AdminHomePage() {
  const [result, requests, courses] = await Promise.all([
    getPlatformOverview(),
    getAllRequests("all"),
    listCoursesAdmin(),
  ]);
  // A failed requests/courses load hides those steps rather than blocking the page.
  const steps = adminSteps(
    requests.ok ? (requests.data ?? []) : [],
    courses.ok ? (courses.data ?? []) : [],
  );

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Platform</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Home
        </h1>
        <p className="max-w-[600px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          {steps.length > 0
            ? `${steps.length === 1 ? "One thing waits" : `${steps.length} things wait`} on the platform team, in order.`
            : "Nothing is waiting on the platform team. Content requests and lessons in review show up here."}
        </p>
      </div>

      {steps.length > 0 && (
        <ol
          className="flex flex-col gap-3"
          aria-label="Waiting on the platform team"
        >
          {steps.map((s, i) =>
            i === 0 ? (
              <li
                key={s.href}
                className="do-first flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6"
              >
                <div className="flex min-w-0 flex-1 gap-4">
                  <StepCircle tone="first" size="lg">
                    1
                  </StepCircle>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <p className="label-warm">1 · Do this first</p>
                    <p className="font-[family-name:var(--font-serif)] text-[20px] leading-snug font-bold text-ink sm:text-[23px]">
                      {s.title}
                    </p>
                    <p className="text-[15px] leading-relaxed text-ink-secondary">
                      {s.why}
                    </p>
                  </div>
                </div>
                <Button
                  asChild
                  size="primary"
                  className="w-full no-underline sm:w-fit sm:shrink-0"
                >
                  <Link href={s.href}>
                    {actionFor(s.href)}
                    <ArrowRight aria-hidden="true" size={16} />
                  </Link>
                </Button>
              </li>
            ) : (
              <li
                key={s.href}
                className="flex flex-col gap-3 rounded-card border border-hairline bg-white p-5 sm:flex-row sm:items-center sm:gap-5 sm:px-6"
              >
                <div className="flex min-w-0 flex-1 gap-4">
                  <StepCircle>{i + 1}</StepCircle>
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="text-[17px] font-semibold text-ink">
                      {s.title}
                    </p>
                    <p className="text-[14.5px] leading-snug text-ink-secondary">
                      {s.why}
                    </p>
                  </div>
                </div>
                <Button
                  asChild
                  size="primary"
                  variant="outline"
                  className={outline}
                >
                  <Link href={s.href}>{actionFor(s.href)}</Link>
                </Button>
              </li>
            ),
          )}
        </ol>
      )}

      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load the platform totals. Please try again."
          }
        />
      ) : (
        <>
          <Section
            id="glance"
            eyebrow="At a glance"
            title="Every account and academy"
          >
            <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
              <BigStat
                value={String(result.data.summary.total)}
                label="Accounts"
              />
              <BigStat
                value={String(result.data.summary.students)}
                label="Students"
              />
              <BigStat
                value={String(result.data.summary.mentors)}
                label="Mentors"
              />
              <BigStat
                value={String(result.data.summary.academyAdmins)}
                label="Academy admins"
              />
              <BigStat
                value={String(result.data.summary.academies)}
                label="Academies"
              />
              <BigStat
                value={String(result.data.summary.suspended)}
                label="Suspended accounts"
              />
            </div>
            <Link href="/admin/analytics" className={more}>
              Analytics <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </Section>

          <Section id="newest" eyebrow="People" title="Newest accounts">
            {result.data.recent.length === 0 ? (
              <p className="text-[15px] text-ink-secondary">No accounts yet.</p>
            ) : (
              <ul>
                {result.data.recent.map((user) => (
                  <li
                    key={user.id}
                    className="border-t border-(--rule) first:border-t-0"
                  >
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="flex min-h-11 items-center justify-between gap-4 py-3.5 no-underline hover:bg-(--tint-selected)"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-[16px] font-bold text-ink">
                          {user.fullName || user.email || "Unnamed account"}
                        </span>
                        <span className="truncate text-[13.5px] text-ink-secondary">
                          {user.email ?? "No email"} · joined{" "}
                          {formatDay(user.createdAt)}
                        </span>
                      </span>
                      <span className="shrink-0 text-[14.5px] font-semibold text-ink-secondary">
                        {ROLE_LABELS[user.role]}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/admin/users" className={more}>
              All users <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </Section>
        </>
      )}
    </div>
  );
}
