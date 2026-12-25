import Link from "next/link";
import { ArrowRight, CalendarClock, MapPin, Video } from "lucide-react";
import { CalendarLeaf } from "@/components/charts/small-visuals";
import { EmptyState } from "@/components/ui/empty-state";
import {
  formatIstDay,
  formatIstTimeRange,
  istDayKey,
} from "@/lib/server/sessions/validation";
import {
  sessionDisplayState,
  type SessionDisplayState,
  type SessionRecord,
} from "@/types/sessions";

// The mentor's session list (Field Manual, T123): sessions grouped by IST day, each a card with a date
// tile, time, batch, audience and place, and a status that is a dot plus text, never colour alone.
// The shared SessionAgenda (Student and Academy still use it) is untouched.
const STATUS: Record<
  SessionDisplayState,
  { label: string; colour: string; dot: string }
> = {
  scheduled: {
    label: "Scheduled",
    colour: "text-brand-accent",
    dot: "bg-brand-accent",
  },
  live: {
    label: "Live now",
    colour: "text-brand-accent",
    dot: "bg-brand-accent",
  },
  completed: {
    label: "Completed",
    colour: "text-ink-secondary",
    dot: "bg-ink-secondary",
  },
  cancelled: {
    label: "Cancelled",
    colour: "text-[#a02828]",
    dot: "bg-[#a02828]",
  },
};

export function MentorSessionList({
  sessions,
  empty,
  hrefBase = "/mentor/sessions",
  showMentor = false,
}: {
  sessions: SessionRecord[];
  empty: { title: string; description: string };
  hrefBase?: string;
  showMentor?: boolean;
}) {
  if (sessions.length === 0) {
    return (
      <div className="rounded-panel border border-hairline bg-white">
        <EmptyState
          icon={<CalendarClock aria-hidden="true" size={22} />}
          title={empty.title}
          description={empty.description}
        />
      </div>
    );
  }
  const days = new Map<string, SessionRecord[]>();
  for (const s of sessions) {
    const key = istDayKey(s.startsAt);
    days.set(key, [...(days.get(key) ?? []), s]);
  }
  return (
    <div className="flex flex-col gap-6">
      {[...days.entries()].map(([key, list]) => (
        <section
          key={key}
          aria-label={formatIstDay(list[0].startsAt)}
          className="flex flex-col gap-2.5"
        >
          <h2 className="label-muted">{formatIstDay(list[0].startsAt)}</h2>
          <ul className="flex flex-col gap-2.5">
            {list.map((s) => {
              const state = sessionDisplayState(s);
              const audience =
                s.meetingKind === "one_to_one"
                  ? "One-to-one"
                  : s.forWholeBatch
                    ? "Whole batch"
                    : `${s.participantIds.length} selected ${s.participantIds.length === 1 ? "student" : "students"}`;
              const place = s.meetingKind
                ? `Live video room${s.endedEarly ? " · ended early" : ""}`
                : s.mode === "online"
                  ? "Online"
                  : (s.location ?? "Offline");
              const Icon =
                s.meetingKind || s.mode === "online" ? Video : MapPin;
              return (
                <li
                  key={s.id}
                  className="rounded-card border border-hairline bg-white"
                >
                  <Link
                    href={`${hrefBase}/${s.id}`}
                    className="flex items-center gap-4 p-4 no-underline hover:bg-(--tint-selected) sm:gap-5 sm:px-6 sm:py-[18px]"
                  >
                    <CalendarLeaf iso={s.startsAt} />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-[16px] leading-snug font-semibold text-ink sm:text-[17px]">
                        {s.title}
                      </span>
                      <span className="text-[14px] leading-snug text-ink-secondary">
                        {formatIstTimeRange(s.startsAt, s.endsAt)}
                        {s.batchName ? ` · ${s.batchName}` : ""}
                        {showMentor && s.mentorName
                          ? ` · with ${s.mentorName}`
                          : ""}{" "}
                        · {audience}
                      </span>
                      <span className="flex items-center gap-1.5 text-[13px] text-ink-secondary">
                        <Icon
                          aria-hidden="true"
                          size={15}
                          className="shrink-0 text-brand-accent"
                        />
                        {place}
                      </span>
                      {s.status === "cancelled" && s.cancelReason && (
                        <span className="text-[13px] text-ink">
                          Cancelled: {s.cancelReason}
                        </span>
                      )}
                      <span
                        className={`mt-1 inline-flex items-center gap-1.5 text-[14px] font-semibold sm:hidden ${STATUS[state].colour}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-2 rounded-full ${STATUS[state].dot}`}
                        />
                        {STATUS[state].label}
                      </span>
                    </span>
                    <span className="hidden items-center gap-5 sm:flex">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap ${STATUS[state].colour}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-2 rounded-full ${STATUS[state].dot}`}
                        />
                        {STATUS[state].label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[15px] font-semibold text-brand-accent">
                        Open <ArrowRight aria-hidden="true" size={16} />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
