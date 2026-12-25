import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import {
  BackLink,
  Facts,
  History,
  PageTitle,
  RoleText,
  StatusDot,
} from "@/components/admin/people/people-parts";
import { MentorStudentsPanel } from "@/components/admin/users/mentor-students-panel";
import { UserAcademyAction } from "@/components/admin/users/user-academy-action";
import { UserAccountActions } from "@/components/admin/users/user-account-actions";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { getAcademyOptions } from "@/lib/server/academies/service";
import {
  getUserDetail,
  USERS_NOT_SET_UP_MESSAGE,
} from "@/lib/server/users/service";
import { getMentorAssignments } from "@/lib/server/mentor-assignments/service";
import { formatDay } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "User" };

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [result, academies] = await Promise.all([
    getUserDetail(id),
    getAcademyOptions(),
  ]);
  // Only an independent mentor (a mentor with no academy) has directly assigned students.
  const independentMentor = result.ok && result.data?.user.role === "mentor" && !result.data.user.academyId;
  const assignments = independentMentor ? await getMentorAssignments(id) : null;

  if (!result.ok && result.error?.code === "not_found") notFound();

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <BackLink href="/admin/users">All users</BackLink>

      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.code === "not_set_up"
              ? USERS_NOT_SET_UP_MESSAGE
              : (result.error?.message ??
                "We couldn't load this user. Please try again.")
          }
        />
      ) : (
        (() => {
          const { user, history, isSelf } = result.data;
          const name = user.fullName || user.email || "Unnamed account";
          return (
            <>
              <div className="flex flex-col gap-3">
                <PageTitle eyebrow="User" title={name} />
                <p className="text-[16px] text-ink-secondary">
                  {user.email ?? "No email on file"}
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <RoleText role={user.role} />
                  <StatusDot active={user.status === "active"} />
                </div>
              </div>

              <Section id="account" eyebrow="Account" title="Account details">
                <Facts
                  items={[
                    {
                      label: "Academy",
                      value: user.academyId ? (
                        <Link
                          href={`/admin/academies/${user.academyId}`}
                          className="font-semibold text-brand-accent no-underline hover:underline"
                        >
                          {user.academyName ?? "View academy"} →
                        </Link>
                      ) : (
                        <span className="text-ink-secondary">
                          Not part of an academy
                        </span>
                      ),
                    },
                    {
                      label: "Phone",
                      value: user.phone ?? (
                        <span className="text-ink-secondary">Not provided</span>
                      ),
                    },
                    {
                      label: "Last login",
                      value: formatDay(user.lastLoginAt) ?? (
                        <span className="text-ink-secondary">Never</span>
                      ),
                    },
                    { label: "Joined", value: formatDay(user.createdAt) },
                    { label: "Sign-in method", value: "Email and password" },
                  ]}
                />
              </Section>

              <Section id="manage" eyebrow="Manage" title="Manage account">
                {isSelf ? (
                  <p className="text-[15px] text-ink-secondary">
                    This is your own account. Another super admin has to change
                    your role or status, so the platform can never be left
                    without one.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    <UserAccountActions
                      userId={user.id}
                      name={name}
                      role={user.role}
                      status={user.status}
                    />
                    {user.role !== "super_admin" &&
                      academies.ok &&
                      academies.data && (
                        <UserAcademyAction
                          userId={user.id}
                          name={name}
                          currentAcademyId={user.academyId}
                          options={academies.data}
                        />
                      )}
                  </div>
                )}
              </Section>

              {independentMentor &&
                (assignments?.ok && assignments.data ? (
                  <MentorStudentsPanel mentorId={user.id} mentorName={name} assigned={assignments.data} />
                ) : (
                  <RetryErrorState message={assignments?.error?.message ?? "We couldn't load this mentor's students. Please try again."} />
                ))}

              <Section id="history" eyebrow="History" title="Account history">
                <History
                  entries={history}
                  empty="No admin changes yet. Role and status changes made by super admins appear here."
                />
              </Section>
            </>
          );
        })()
      )}
    </div>
  );
}
