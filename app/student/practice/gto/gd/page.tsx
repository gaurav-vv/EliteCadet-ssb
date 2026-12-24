import type { Metadata } from "next";
import Link from "next/link";
import { Bot, MessagesSquare } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { GdStart } from "@/components/discussion/gd-start";
import { AttemptStatus, FEEDBACK_STATUS, PageIntro, SectionHead } from "@/components/gto-interview/page-parts";
import { EmptyState } from "@/components/ui/empty-state";
import { getMyDiscussions, listGdTopics } from "@/lib/server/ai/discussion";
import { SPEAKERS } from "@/lib/practice/discussion";
import { formatIstDay } from "@/lib/server/sessions/validation";
import type { GdSummary } from "@/types/discussion";

export const metadata: Metadata = { title: "Group Discussion" };

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function status(d: GdSummary) {
  return d.status === "active" ? { tone: "progress" as const, label: "In progress" } : FEEDBACK_STATUS[d.feedback];
}

const AT_THE_SSB = "The discussion is spoken, in a live group. Getting a word in, listening and timing can only be practised with real people — your batch or friends.";

// FR-GTO-03: text practice with simulated participants, clearly labelled, and
// honest about what still needs a real group (FR-GTO-02).
export default async function GroupDiscussionPage() {
  const [topics, past] = await Promise.all([listGdTopics(), getMyDiscussions(10)]);
  const people = (["arjun", "meera", "kabir"] as const).map((k) => ({ key: k, name: SPEAKERS[k].name, style: capitalise(SPEAKERS[k].style ?? "") }));
  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-8">
      <PageIntro back={{ href: "/student/practice/gto", label: "GTO preparation" }} eyebrow="Step 2 · Practise · Day 3 GTO" title="Group Discussion" intro="Discuss a topic in writing with three simulated participants. You make five points; then you get feedback on how you took part." />

      {/* Phone: who the others are comes first. */}
      <div role="note" className="flex flex-col gap-2.5 rounded-card border border-hairline bg-white p-4 lg:hidden">
        <p className="flex items-start gap-2.5 text-[15px] leading-normal text-ink">
          <Bot aria-hidden="true" size={20} className="mt-px shrink-0" />
          <strong className="font-semibold">The others are simulated, not real people.</strong>
        </p>
        <ul className="ruled flex flex-col border-t border-(--rule) text-[14px] leading-snug">
          {people.map((p) => (
            <li key={p.key} className="flex gap-2.5 py-2">
              <span className="w-14 shrink-0 font-semibold text-ink">{p.name}</span>
              <span className="text-ink-secondary">{p.style}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3 lg:gap-8">
        <section aria-labelledby="gd-pick" className="flex flex-col gap-4 rounded-panel border border-hairline bg-white px-4 py-5 sm:gap-5 sm:p-8 lg:col-span-2">
          <SectionHead id="gd-pick" label="Step 1 of 3 · Choose a topic" title="What will you discuss?" intro="Pick the topic you could speak on for five points. You can try the others later." />
          {!topics.ok || !topics.data ? (
            <RetryErrorState message={topics.error?.message ?? "We couldn't load discussion topics. Please try again."} />
          ) : topics.data.length === 0 ? (
            <EmptyState icon={<MessagesSquare aria-hidden="true" size={22} />} title="No topics yet" description="Discussion topics appear here once the platform team adds them." />
          ) : (
            <GdStart topics={topics.data} />
          )}
        </section>

        <aside className="hidden flex-col gap-6 lg:flex">
          <section aria-labelledby="gd-who" className="flex flex-col gap-1 rounded-panel border border-hairline bg-white p-7">
            <h2 id="gd-who" className="label-muted mb-1.5">
              Who you will discuss with
            </h2>
            <p className="mb-1.5 text-[15px] leading-normal text-ink">
              <strong className="font-semibold">The other participants are simulated,</strong> not real people.
            </p>
            {people.map((p) => (
              <div key={p.key} className="flex flex-col gap-1 border-t border-(--rule) py-3">
                <div className="flex items-center gap-2">
                  <span className="text-[16px] font-semibold text-ink">{p.name}</span>
                  <span className="inline-flex items-center gap-1 rounded-control border border-hairline px-2 py-0.5 text-[12px] text-ink-secondary">
                    <Bot aria-hidden="true" size={12} />
                    Simulated
                  </span>
                </div>
                <span className="text-[14px] text-ink-secondary">{p.style}</span>
              </div>
            ))}
          </section>
          <section aria-labelledby="gd-real" className="flex flex-col gap-2 rounded-panel border border-hairline bg-white p-7">
            <h2 id="gd-real" className="label-muted">
              At the SSB
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-secondary">{AT_THE_SSB}</p>
          </section>
        </aside>
      </div>

      {past.ok && past.data && past.data.length > 0 && (
        <section aria-labelledby="gd-past" className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white px-4 pt-5 pb-2 sm:gap-4 sm:p-8">
          <SectionHead id="gd-past" label="History · last 10" title="Your discussions" intro="Open one to continue it or read its feedback." />
          <ul className="flex flex-col md:border-t md:border-ink">
            {past.data.map((d) => {
              const s = status(d);
              const meta = `${formatIstDay(d.createdAt)} · ${d.studentTurns} of ${d.maxTurns} points`;
              return (
                <li key={d.id} className="border-t border-(--rule) md:border-t-0 md:border-b">
                  <Link href={`/student/practice/gto/gd/${d.id}`} className="row-hover-tint flex min-h-[76px] items-center gap-2.5 py-2.5 text-ink no-underline md:grid md:min-h-16 md:grid-cols-[minmax(0,1fr)_180px_180px_24px] md:gap-4 md:px-2">
                    <span className="flex min-w-0 flex-1 flex-col gap-1 md:contents">
                      <span className="text-[15px] leading-snug font-semibold md:truncate md:text-[16px]">{d.topic}</span>
                      <span className="text-[13px] text-ink-secondary md:text-[14px]">{meta}</span>
                      <AttemptStatus tone={s.tone} label={s.label} />
                    </span>
                    <span aria-hidden="true" className="text-ink-secondary">
                      →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="gd-real-phone" className="flex flex-col gap-1.5 border-t border-ink pt-3.5 lg:hidden">
        <h2 id="gd-real-phone" className="label-muted">
          At the SSB
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">{AT_THE_SSB}</p>
      </section>
    </div>
  );
}
