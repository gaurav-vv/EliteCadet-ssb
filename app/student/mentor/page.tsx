import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { DeleteConversation } from "@/components/ai-mentor/delete-conversation";
import { MentorChat } from "@/components/ai-mentor/mentor-chat";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { PageHeader } from "@/components/ui/page-header";
import { getConversation, listConversations } from "@/lib/server/ai-mentor/service";
import { getMyPreferences } from "@/lib/server/student/preferences";
import { toLocale } from "@/lib/i18n/messages";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { AI_MENTOR_RETENTION } from "@/types/ai-mentor";

export const metadata: Metadata = { title: "AI Mentor" };

export default async function AiMentorPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const [list, current, prefs] = await Promise.all([listConversations(), c ? getConversation(c) : Promise.resolve(null), getMyPreferences()]);
  const locale = toLocale(prefs.ok ? prefs.data?.preferredLanguage : "en");
  if (current && !current.ok && current.error?.code === "not_found") notFound();
  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader eyebrow="Learn · Ask a question" title="AI Mentor" subtitle="Answers grounded in approved lessons and your own progress. Ask why any time, or pass a question to your mentor." />
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="flex flex-col gap-3" aria-label="Your conversations">
          <Link href="/student/mentor" className="inline-flex min-h-11 items-center text-sm text-brand-accent hover:underline">
            + New conversation
          </Link>
          {list.ok && list.data && list.data.length > 0 && (
            <ListPanel>
              {list.data.map((x) => (
                <ListRow key={x.id} href={`/student/mentor?c=${x.id}`} selected={x.id === c}>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm text-ink">{x.title}</span>
                    <span className="text-[12px] text-ink-secondary">{formatIstDay(x.lastMessageAt)}</span>
                  </span>
                </ListRow>
              ))}
            </ListPanel>
          )}
          <p className="text-[12px] text-ink-secondary">{AI_MENTOR_RETENTION}</p>
        </aside>
        <section aria-label="Conversation" className="flex min-w-0 flex-col gap-4">
          {!list.ok ? (
            <RetryErrorState message={list.error?.message ?? "We couldn't load the AI Mentor. Please try again."} />
          ) : current && (!current.ok || !current.data) ? (
            <RetryErrorState message={current.error?.message ?? "We couldn't load this conversation. Please try again."} />
          ) : (
            <>
              {current?.data && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="truncate text-[18px] font-semibold text-ink">{current.data.title}</h2>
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
