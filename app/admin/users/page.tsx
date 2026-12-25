import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/academy/shared/pagination";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { InviteMentorForm } from "@/components/academy/invite-mentor-form";
import {
  Avatar,
  PageTitle,
  RoleText,
  StatusDot,
} from "@/components/admin/people/people-parts";
import { UserToolbar } from "@/components/admin/users/user-toolbar";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { SectionLinks } from "@/components/ui/section-links";
import { PEOPLE_LINKS } from "@/lib/admin/sections";
import { inviteIndependentMentorAction } from "@/lib/actions/users";
import {
  getUserList,
  USERS_NOT_SET_UP_MESSAGE,
} from "@/lib/server/users/service";
import {
  buildUserListQuery,
  parseUserListParams,
} from "@/lib/server/users/validation";
import { formatDay } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "User Management" };

const COLS = "sm:grid-cols-[2.4fr_1.1fr_1.5fr_1fr_1.1fr]";

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseUserListParams(await searchParams);
  const result = await getUserList(params);

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <PageTitle
        eyebrow="People"
        title="Users"
        sub="Every student, mentor, academy admin and super admin on the platform."
      />
      <SectionLinks
        label="People"
        links={PEOPLE_LINKS}
        current="/admin/users"
      />

      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.code === "not_set_up"
              ? USERS_NOT_SET_UP_MESSAGE
              : (result.error?.message ??
                "We couldn't load users. Please try again.")
          }
        />
      ) : (
        <section aria-label="User list" className="flex flex-col gap-4">
          <UserToolbar params={params} />
          {result.data.total === 0 ? (
            <div className="rounded-panel border border-hairline bg-white px-6 py-10 text-center">
              <p className="text-[18px] font-bold text-ink">
                No users match your filters
              </p>
              <p className="mt-1 text-[15px] text-ink-secondary">
                Try a different search or clear the filters.
              </p>
              <Link
                href="/admin/users"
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
                <span>User</span>
                <span>Role</span>
                <span>Academy</span>
                <span>Status</span>
                <span>Last login</span>
              </div>
              <ul>
                {result.data.rows.map((u) => (
                  <li
                    key={u.id}
                    className="border-t border-(--rule) first:border-t-0 sm:first:border-t"
                  >
                    <Link
                      href={`/admin/users/${u.id}`}
                      className={`grid gap-1.5 px-2 py-3.5 no-underline hover:bg-(--tint-selected) sm:items-center sm:gap-4 ${COLS}`}
                    >
                      <span className="flex min-w-0 items-center gap-3.5">
                        <Avatar name={u.fullName || u.email || "?"} />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-[16px] font-bold text-ink">
                            {u.fullName || "Unnamed account"}
                          </span>
                          <span className="truncate text-[13.5px] text-ink-secondary">
                            {u.email ?? "No email"}
                          </span>
                        </span>
                      </span>
                      <RoleText role={u.role} />
                      <span className="text-[15px] text-ink">
                        {u.academyName ?? (
                          <span className="text-ink-secondary">None</span>
                        )}
                      </span>
                      <StatusDot active={u.status === "active"} />
                      <span className="text-[15px] text-ink-secondary">
                        {formatDay(u.lastLoginAt) ?? "Never"}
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
                  `/admin/users${buildUserListQuery({ ...params, page })}`
                }
                noun={{ one: "user", many: "users" }}
              />
            </div>
          )}
        </section>
      )}

      <Section
        id="invite"
        eyebrow="Invite"
        title="Invite an independent mentor"
        sub="For a mentor who works on their own, not for an academy. They get an email to set their password. Academy admins invite their own mentors from their Mentors page."
      >
        <InviteMentorForm action={inviteIndependentMentorAction} embedded />
      </Section>
    </div>
  );
}
