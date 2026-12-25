import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AcademyFormDialog } from "@/components/admin/academies/academy-form-dialog";
import { AddMemberForm } from "@/components/admin/academies/add-member-form";
import {
  BackLink,
  Facts,
  History,
  PageTitle,
  RoleText,
  StatusDot,
} from "@/components/admin/people/people-parts";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import {
  changeAcademyStatusAction,
  removeAcademyMemberAction,
} from "@/lib/actions/academies";
import { getAcademyDetail } from "@/lib/server/academies/service";
import { formatDay } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Academy" };

const none = (t: string) => <span className="text-ink-secondary">{t}</span>;

export default async function AcademyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getAcademyDetail(id);
  if (!result.ok && result.error?.code === "not_found") notFound();

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <BackLink href="/admin/academies">All academies</BackLink>

      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this academy. Please try again."
          }
        />
      ) : (
        (() => {
          const { academy, counts, members, history } = result.data;
          const suspending = academy.status === "active";
          return (
            <>
              <PageTitle
                eyebrow="Academy"
                title={academy.name}
                sub={academy.description ?? "No description yet"}
                action={
                  <div className="flex flex-wrap gap-3">
                    <AcademyFormDialog academy={academy} />
                    <ConfirmActionDialog
                      triggerLabel={
                        suspending ? "Suspend academy" : "Reactivate academy"
                      }
                      title={
                        suspending
                          ? "Suspend this academy?"
                          : "Reactivate this academy?"
                      }
                      description={
                        suspending
                          ? `Everyone in ${academy.name} (admins, mentors and students) will be signed out and can't log in until it's reactivated. Their data is kept.`
                          : `Members of ${academy.name} will be able to log in again.`
                      }
                      confirmLabel={
                        suspending ? "Suspend academy" : "Reactivate academy"
                      }
                      destructive={suspending}
                      action={changeAcademyStatusAction.bind(
                        null,
                        academy.id,
                        suspending ? "suspended" : "active",
                      )}
                    />
                  </div>
                }
              />
              <StatusDot active={academy.status === "active"} />

              <Section
                id="details"
                eyebrow="Details"
                title="About this academy"
              >
                <Facts
                  items={[
                    {
                      label: "Contact email",
                      value: academy.contactEmail ?? none("Not provided"),
                    },
                    {
                      label: "Contact phone",
                      value: academy.contactPhone ?? none("Not provided"),
                    },
                    { label: "Created", value: formatDay(academy.createdAt) },
                    {
                      label: "Admins · Mentors · Students",
                      value: `${counts.admins} · ${counts.mentors} · ${counts.students}`,
                    },
                  ]}
                />
              </Section>

              <Section id="members" eyebrow="Members" title="Who belongs here">
                <AddMemberForm academyId={academy.id} />
                {members.length === 0 ? (
                  <p className="text-[15px] text-ink-secondary">
                    No members yet. Add an academy admin first, then mentors and
                    students.
                  </p>
                ) : (
                  <ul>
                    {members.map((m) => (
                      <li
                        key={m.id}
                        className="flex flex-col justify-between gap-2 border-t border-(--rule) py-3.5 sm:flex-row sm:items-center sm:gap-4"
                      >
                        <Link
                          href={`/admin/users/${m.id}`}
                          className="flex min-w-0 flex-col no-underline hover:underline"
                        >
                          <span className="truncate text-[16px] font-bold text-ink">
                            {m.fullName || m.email || "Unnamed account"}
                          </span>
                          <span className="truncate text-[13.5px] text-ink-secondary">
                            {m.email ?? "No email"}
                          </span>
                        </Link>
                        <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1">
                          <RoleText role={m.role} />
                          <StatusDot active={m.status === "active"} />
                          {m.role === "student" && (
                            <ConfirmActionDialog
                              triggerLabel="Remove"
                              triggerAriaLabel={`Remove ${m.fullName || m.email} from ${academy.name}`}
                              title="Remove from academy?"
                              description={`${m.fullName || m.email} will no longer belong to ${academy.name}. Their account and history are kept.`}
                              confirmLabel="Remove"
                              destructive
                              action={removeAcademyMemberAction.bind(
                                null,
                                academy.id,
                                m.id,
                              )}
                            />
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="text-[13.5px] text-ink-secondary">
                  To remove a mentor or academy admin, change their role on
                  their user page first.
                </p>
              </Section>

              <Section id="history" eyebrow="History" title="Academy history">
                <History
                  entries={history}
                  empty="No changes yet. Edits, status changes and membership changes appear here."
                />
              </Section>
            </>
          );
        })()
      )}
    </div>
  );
}
