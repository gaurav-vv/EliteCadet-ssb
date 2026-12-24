import type { Metadata } from "next";
import Link from "next/link";
import { UserCog } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AddMentorPanel } from "@/components/academy/add-mentor-panel";
import { MentorInviteActions } from "@/components/academy/mentor-invite-actions";
import { EmptyState } from "@/components/ui/empty-state";
import { getAcademyMentors } from "@/lib/server/academy-people/service";

export const metadata: Metadata = { title: "Mentors" };

const SENT = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

// Status is dot + text (AGENTS.md §7.10), with what it means for logging in.
const ACCESS = {
  active: { label: "Active", color: "text-brand-accent" },
  not_invited: {
    label: "Added, not invited (can't log in)",
    color: "text-ink-secondary",
  },
  invited: { label: "Invite pending", color: "text-[#a14b05]" },
  expired: { label: "Invite expired", color: "text-[#a14b05]" },
  suspended: { label: "Suspended", color: "text-[#a14b05]" },
} as const;

// The academy's real mentors (profiles), with the batches each one is on.
export default async function MentorsPage() {
  const result = await getAcademyMentors();
  const mentors = result.data ?? [];
  const tab = "inline-flex min-h-11 items-center text-[15.5px] no-underline";

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">People</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Mentors
        </h1>
        <p className="max-w-[600px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Your academy&apos;s mentors and the batches they teach.
        </p>
      </div>
      <nav aria-label="People" className="flex gap-6 border-b border-hairline">
        <Link href="/academy/students" className={`${tab} text-ink-secondary`}>
          Students
        </Link>
        <Link href="/academy/batches" className={`${tab} text-ink-secondary`}>
          Batches
        </Link>
        <Link
          href="/academy/mentors"
          aria-current="page"
          className={`${tab} -mb-px border-b-[3px] border-brand-accent font-bold text-ink`}
        >
          Mentors
        </Link>
      </nav>
      <AddMentorPanel />

      {!result.ok ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load your mentors. Please try again."
          }
        />
      ) : mentors.length === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<UserCog aria-hidden="true" size={22} />}
            title="No mentors yet"
            description="Invite or add your first mentor above, then assign them to a batch."
          />
        </div>
      ) : (
        <ul className="flex flex-col rounded-panel border border-hairline bg-white px-4 py-1 sm:px-7">
          {mentors.map((m) => (
            <li
              key={m.id}
              className="flex flex-col justify-between gap-4 border-t border-(--rule) py-5 first:border-t-0 sm:flex-row"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="truncate text-[16.5px] font-bold text-ink">
                  {m.fullName || m.email || "Unnamed mentor"}
                </p>
                <p className="truncate text-[14px] text-ink-secondary">
                  {m.email ?? "No email"}
                </p>
                {m.specialization.length > 0 && (
                  <p className="truncate text-[13.5px] text-ink-secondary">
                    {m.specialization.join(" · ")}
                  </p>
                )}
                <p className="text-[13.5px] text-ink-secondary">
                  {m.batches.length > 0
                    ? m.batches.map((b, i) => (
                        <span key={b.id}>
                          {i > 0 && ", "}
                          <Link
                            href={`/academy/batches/${b.id}`}
                            className="text-ink-secondary underline-offset-2 hover:underline"
                          >
                            {b.name}
                          </Link>
                        </span>
                      ))
                    : "Not on a batch yet"}
                </p>
              </div>
              <div className="flex flex-col items-start gap-2 sm:items-end">
                <span
                  className={`inline-flex items-center gap-2 text-[14.5px] font-semibold ${ACCESS[m.access].color}`}
                >
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-current"
                  />
                  {ACCESS[m.access].label}
                </span>
                {m.inviteSentAt &&
                  (m.access === "invited" || m.access === "expired") && (
                    <p className="text-[13px] text-ink-secondary">
                      Sent {SENT.format(new Date(m.inviteSentAt))} IST
                    </p>
                  )}
                {(m.access === "not_invited" ||
                  m.access === "invited" ||
                  m.access === "expired") && (
                  <MentorInviteActions
                    mentorId={m.id}
                    name={m.fullName || m.email || "this mentor"}
                    access={m.access}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
