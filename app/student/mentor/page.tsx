import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown, Plus } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { DeleteConversation } from "@/components/ai-mentor/delete-conversation";
import { MentorChat } from "@/components/ai-mentor/mentor-chat";
import { MeHeader, panel } from "@/components/me/me-header";
import { getConversation, listConversations } from "@/lib/server/ai-mentor/service";
import { getMyPreferences } from "@/lib/server/student/preferences";
import { toLocale } from "@/lib/i18n/messages";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { AI_MENTOR_RETENTION, type MentorConversationSummary } from "@/types/ai-mentor";

export const metadata: Metadata = { title: "AI Mentor" };

// AI Mentor (T108) in the Field Manual layout (T123): your conversations
// beside the open one on a wide screen, folded into one row on a phone.
export default async function AiMentorPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const [list, current, prefs] = await Promise.all([listConversations(), c ? getConversation(c) : Promise.resolve(null), getMyPreferences()]);
  const locale = toLocale(prefs.ok ? prefs.data?.preferredLanguage : "en");
  if (current && !current.ok && current.error?.code === "not_found") notFound();
  const conversations = list.ok && list.data ? list.data : [];
  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <MeHeader back={{ href: "/student/learn", label: "Learn" }} eyebrow="Learn · Ask a question" title="AI Mentor" intro="Answers grounded in approved lessons and your own progress. Ask why any time, or pass a question to your mentor." />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-8">
        {/* Phone: one folded row with the count and a "New" link. */}
        <section aria-label="Your conversations" className={panel("lg:hidden")}>
          <div className="flex items-stretch">
            {conversations.length > 0 ? (
              <details className="group min-w-0 flex-1">
                <summary className="flex min-h-[54px] cursor-pointer list-none items-center justify-between gap-2 px-4 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  Your conversations · {conversations.length}
                  <ChevronDown aria-hidden="true" size={16} className="text-ink-secondary transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-2 pb-2">
                  <ConversationList items={conversations} current={c} compact />
                  <p className="px-2.5 pt-2.5 pb-1 text-[13px] leading-normal text-ink-secondary">{AI_MENTOR_RETENTION}</p>
                </div>
              </details>
            ) : (
              <p className="flex min-h-[54px] flex-1 items-center px-4 text-[15px] text-ink-secondary">No conversations yet</p>
            )}
            <Link href="/student/mentor" className="inline-flex min-h-[54px] shrink-0 items-center gap-1 self-start border-l border-(--rule) px-4 text-[15px] font-semibold text-brand-accent no-underline">
              <Plus aria-hidden="true" size={16} />
              New
            </Link>
          </div>
        </section>

        <aside aria-label="Your conversations" className={panel("hidden gap-3 p-5 lg:flex")}>
          <Link href="/student/mentor" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-button border border-brand-accent text-[15px] font-semibold text-brand-accent no-underline hover:bg-surface-base">
            <Plus aria-hidden="true" size={16} />
            New conversation
          </Link>
          {conversations.length > 0 && (
            <>
              <p className="label-muted pt-1.5">Your conversations</p>
              <ConversationList items={conversations} current={c} />
            </>
          )}
          <p className="border-t border-(--rule) pt-2 text-[13px] leading-normal text-ink-secondary">{AI_MENTOR_RETENTION}</p>
        </aside>

        <section aria-label={current?.data ? undefined : "Conversation"} aria-labelledby={current?.data ? "conversation-title" : undefined} className={panel("min-w-0 gap-4 px-4 py-4.5 sm:gap-5 sm:px-8 sm:py-7")}>
          {!list.ok ? (
            <RetryErrorState message={list.error?.message ?? "We couldn't load the AI Mentor. Please try again."} />
          ) : current && (!current.ok || !current.data) ? (
            <RetryErrorState message={current.error?.message ?? "We couldn't load this conversation. Please try again."} />
          ) : (
            <>
              {current?.data && (
                <div className="flex items-center justify-between gap-3 border-b border-(--rule) pb-3 sm:pb-4">
                  <h2 id="conversation-title" className="min-w-0 truncate text-[19px] font-bold text-ink sm:text-[22px]">
                    {current.data.title}
                  </h2>
                  <DeleteConversation id={current.data.id} />
                </div>
              )}
              <MentorChat key={current?.data?.id ?? "new"} conversation={current?.data ?? null} locale={locale} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function ConversationList({ items, current, compact = false }: { items: MentorConversationSummary[]; current?: string; compact?: boolean }) {
  return (
    <ul className={compact ? undefined : "ruled"}>
      {items.map((x) => (
        <li key={x.id} className={compact ? "border-t border-(--rule)" : undefined}>
          <Link
            href={`/student/mentor?c=${x.id}`}
            aria-current={x.id === current ? "page" : undefined}
            className={
              compact
                ? "mentor-convo flex min-h-12 items-center justify-between gap-3 rounded-control px-2.5 text-[15px] text-ink no-underline hover:bg-surface-base"
                : "mentor-convo flex flex-col gap-0.5 rounded-control p-3 text-ink no-underline hover:bg-surface-base"
            }
          >
            <span className="min-w-0 truncate text-[15px]">{x.title}</span>
            <span className="shrink-0 text-[13px] font-normal text-ink-secondary">{formatIstDay(x.lastMessageAt)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
