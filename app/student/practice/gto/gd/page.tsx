import type { Metadata } from "next";
import Link from "next/link";
import { Bot, MessagesSquare } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { GdStart } from "@/components/discussion/gd-start";
import { EmptyState } from "@/components/ui/empty-state";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { PageHeader } from "@/components/ui/page-header";
import { getMyDiscussions, listGdTopics } from "@/lib/server/ai/discussion";
import { SPEAKERS } from "@/lib/practice/discussion";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Group Discussion" };

const FEEDBACK = { none: "In progress", pending: "Feedback on its way", ready: "Feedback ready", unavailable: "Feedback unavailable" } as const;

// FR-GTO-03: text practice with simulated participants, clearly labelled, and
// honest about what still needs a real group (FR-GTO-02).
export default async function GroupDiscussionPage() {
  const [topics, past] = await Promise.all([listGdTopics(), getMyDiscussions(10)]);
  const people = (["arjun", "meera", "kabir"] as const).map((k) => SPEAKERS[k]);
  return (
    <div className="flex flex-col gap-6 pb-10">
      <Link href="/student/practice/gto" className="text-xs text-brand-accent hover:underline">
        ← GTO preparation
      </Link>
      <PageHeader eyebrow="Practice · GTO" title="Group Discussion" subtitle="Discuss a topic in writing with three simulated participants. You make five points; then you get feedback on how you took part." />
      <div className="flex flex-col gap-2 rounded-control border border-hairline bg-white px-4 py-3 text-[13px] text-ink-secondary">
        <p className="flex items-start gap-2">
          <Bot aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong className="text-ink">The other participants are simulated, not real people.</strong> {people.map((p) => `${p.name} ${p.style}`).join("; ")}.
          </span>
        </p>
        <p>At the SSB the discussion is spoken, in a live group. Getting a word in, listening and timing can only be practised with real people — your batch or friends.</p>
      </div>

      {!topics.ok || !topics.data ? (
        <RetryErrorState message={topics.error?.message ?? "We couldn't load discussion topics. Please try again."} />
      ) : topics.data.length === 0 ? (
        <div className="glass-regular rounded-card">
          <EmptyState icon={<MessagesSquare aria-hidden="true" size={22} />} title="No topics yet" description="Discussion topics appear here once the platform team adds them." />
        </div>
      ) : (
        <GdStart topics={topics.data} />
      )}

      {past.ok && past.data && past.data.length > 0 && (
        <section aria-labelledby="past-gd" className="flex flex-col gap-3">
          <h2 id="past-gd" className="text-[18px] font-semibold text-ink">Your discussions</h2>
          <ListPanel>
            {past.data.map((d) => (
              <ListRow key={d.id} href={`/student/practice/gto/gd/${d.id}`}>
                <span className="min-w-0">
                  <span className="block truncate text-sm text-ink">{d.topic}</span>
                  <span className="block text-[13px] text-ink-secondary">
                    {formatIstDay(d.createdAt)} · {d.studentTurns} of {d.maxTurns} points
                  </span>
                </span>
                <span className="shrink-0 text-[13px] text-ink-secondary">{FEEDBACK[d.feedback]}</span>
              </ListRow>
            ))}
          </ListPanel>
        </section>
      )}
    </div>
  );
}
