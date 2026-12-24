"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ThumbsDown, ThumbsUp, UserRound } from "lucide-react";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { askAction, escalateAction, rateAction, retryAction } from "@/lib/actions/ai-mentor";
import { translator, type Locale } from "@/lib/i18n/messages";
import type { MentorConversation, MentorMessage } from "@/types/ai-mentor";
import "@/styles/t123-me.css";

const FROM: Record<MentorMessage["evidence"][number]["from"], string> = { lesson: "Lesson", your_progress: "Your progress", your_plan: "Your plan" };
const STARTERS = ["aiMentor.starter1", "aiMentor.starter2", "aiMentor.starter3"] as const;

type Result = { ok: boolean; error?: { message: string } };

function Why({ m }: { m: MentorMessage }) {
  const [open, setOpen] = useState(false);
  if (m.sources.length === 0 && m.evidence.length === 0) return <p className="text-[14px] text-ink-secondary">No approved lesson or record was used for this reply.</p>;
  return (
    <div className="flex flex-col gap-2">
      <button type="button" className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent hover:underline" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? "Hide why" : "Why? Show the evidence"}
      </button>
      {open && (
        <div className="flex flex-col gap-2.5 rounded-control border border-hairline p-3.5 text-[14px] leading-normal sm:p-4 sm:text-[15px]">
          {m.evidence.length > 0 && (
            <ul className="flex flex-col gap-2.5">
              {m.evidence.map((e, i) => (
                <li key={i} className="text-ink">
                  <span className="text-ink-secondary">{FROM[e.from]}: </span>
                  {e.statement}
                </li>
              ))}
            </ul>
          )}
          {m.sources.length > 0 && (
            <div className={m.evidence.length > 0 ? "flex flex-col gap-0.5 border-t border-(--rule) pt-2.5" : "flex flex-col gap-0.5"}>
              <span className="text-ink-secondary">Approved lessons used</span>
              {m.sources.map((s) => (
                <Link key={s.id} href={`/student/learn/${s.courseSlug}/${s.lessonId}`} className="w-fit font-semibold text-brand-accent hover:underline">
                  {s.title} (version {s.version})
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AssistantMessage({ m, onAct, pending, label }: { m: MentorMessage; onAct: (fn: () => Promise<Result>, done?: string) => void; pending: boolean; label: string }) {
  if (m.status === "pending") {
    return (
      <div role="status" className="flex flex-col gap-1.5 border-l-3 border-hairline py-2.5 pl-3.5 sm:pl-5">
        <span className="label-muted">AI-assisted · Preparing</span>
        <span className="text-[15px] leading-normal text-ink-secondary">Looking through the approved lessons and your progress…</span>
      </div>
    );
  }
  if (m.status === "failed") {
    return (
      <div className="flex flex-col gap-2.5 border-l-3 border-hairline py-2.5 pl-3.5 sm:pl-5">
        <span className="label-muted">AI-assisted · Not answered</span>
        <span className="text-[15px] leading-normal text-ink-secondary">I couldn&apos;t answer just now. Your question is saved.</span>
        <Button type="button" size="primary" variant="outline" className="w-fit border-brand-accent text-brand-accent" disabled={pending} onClick={() => onAct(() => retryAction(m.id))}>
          Try again
        </Button>
      </div>
    );
  }
  return (
    <article className="flex flex-col gap-2.5 border-l-3 border-brand-accent py-0.5 pl-3.5 sm:gap-3 sm:py-1 sm:pl-5" aria-label="AI Mentor reply">
      <p className="label-muted leading-relaxed">{label}</p>
      <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink sm:text-[16px]">{m.body}</p>
      <Why m={m} />
      {m.escalateSuggested && !m.escalated && <p className="text-[15px] text-ink">This is one for your mentor{m.escalateReason ? ` (${m.escalateReason})` : ""}. You can send them your question.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[14px] text-ink-secondary">Helpful?</span>
        <button type="button" className="mentor-rate inline-flex size-11 items-center justify-center rounded-control text-ink disabled:opacity-50" aria-label="Helpful" aria-pressed={m.helpful === true} disabled={pending} onClick={() => onAct(() => rateAction(m.id, true))}>
          <ThumbsUp aria-hidden="true" size={18} />
        </button>
        <button type="button" className="mentor-rate inline-flex size-11 items-center justify-center rounded-control text-ink disabled:opacity-50" aria-label="Not helpful" aria-pressed={m.helpful === false} disabled={pending} onClick={() => onAct(() => rateAction(m.id, false))}>
          <ThumbsDown aria-hidden="true" size={18} />
        </button>
        <span className="flex-1" />
        {m.escalated ? (
          <span className="text-[14px] text-ink-secondary">Sent to your mentor</span>
        ) : (
          <Button type="button" size="primary" variant="outline" className="border-brand-accent text-brand-accent" disabled={pending} onClick={() => onAct(() => escalateAction(m.id), "Sent to your mentor. Their answer will appear here.")}>
            Ask my mentor
          </Button>
        )}
      </div>
    </article>
  );
}

export function MentorChat({ conversation, locale = "en" }: { conversation: MentorConversation | null; locale?: Locale }) {
  const t = translator(locale);
  const router = useRouter();
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const messages = conversation?.messages ?? [];
  const waiting = messages.some((m) => m.status === "pending");

  async function act(fn: () => Promise<Result>, done?: string) {
    setPending(true);
    setMsg(null);
    try {
      const r = await fn();
      if (!r.ok) setMsg({ ok: false, text: r.error?.message ?? "That didn't work. Please try again." });
      else {
        if (done) setMsg({ ok: true, text: done });
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: "We couldn't reach the server. Check your connection and try again." });
    } finally {
      setPending(false);
    }
  }

  async function send(question: string) {
    if (question.trim().length < 2) return;
    setPending(true);
    setMsg(null);
    try {
      const r = await askAction(conversation?.id ?? null, question);
      if (!r.ok || !r.data) return setMsg({ ok: false, text: r.error?.message ?? "We couldn't send your question. Please try again." });
      setText("");
      if (!conversation) router.push(`/student/mentor?c=${r.data.conversationId}`);
      else router.refresh();
    } catch {
      setMsg({ ok: false, text: "We couldn't reach the server. Your question is still in the box — please try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <PendingRefresh active={waiting} intervalMs={2000} maxMs={120_000} />
      {messages.length === 0 ? (
        <div className="flex flex-col gap-3.5">
          <p className="label-muted">New conversation</p>
          <h2 className="text-[21px] leading-snug font-bold text-ink sm:text-[24px]">{t("aiMentor.emptyTitle")}</h2>
          <p className="text-[15px] leading-relaxed text-ink-secondary">{t("aiMentor.emptyBody")}</p>
          <p className="pt-1 text-[14px] font-semibold text-ink">Not sure where to start? Try one:</p>
          <div className="flex flex-col gap-2.5">
            {STARTERS.map((k) => (
              <button
                key={k}
                type="button"
                className="flex min-h-[52px] items-center justify-between gap-3 rounded-control border border-hairline bg-white px-3.5 py-2.5 text-left text-[15px] leading-snug text-ink hover:border-ink-secondary disabled:opacity-50"
                disabled={pending}
                onClick={() => void send(t(k))}
              >
                {t(k)}
                <ArrowRight aria-hidden="true" size={16} className="shrink-0 text-ink-secondary" />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <ol className="flex flex-col gap-4 sm:gap-4.5" aria-label="Conversation">
          {messages.map((m) => (
            <li key={m.id} className={m.role === "student" ? "flex justify-end" : undefined}>
              {m.role === "student" ? (
                <p className="max-w-[85%] rounded-card border border-hairline bg-surface-base px-3.5 py-3 text-[15px] leading-normal whitespace-pre-wrap text-ink sm:max-w-[75%] sm:px-4.5 sm:py-3.5 sm:text-[16px]">
                  <span className="sr-only">You: </span>
                  {m.body}
                </p>
              ) : m.role === "mentor" ? (
                <article className="flex flex-col gap-2 rounded-card border border-hairline px-4 py-4 sm:px-5 sm:py-4.5" aria-label="Answer from your mentor">
                  <p className="inline-flex items-center gap-2 text-[14px] font-semibold text-ink">
                    <UserRound aria-hidden="true" size={16} />
                    Your mentor
                  </p>
                  <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink sm:text-[16px]">{m.body}</p>
                </article>
              ) : (
                <AssistantMessage m={m} onAct={(fn, done) => void act(fn, done)} pending={pending} label={t("aiMentor.label")} />
              )}
            </li>
          ))}
        </ol>
      )}
      <form
        aria-label="Ask a question"
        className="flex flex-col gap-2.5 border-t border-(--rule) pt-4 sm:pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        <Label htmlFor="mentor-q" className="text-[15px] font-semibold text-ink">
          Your question
        </Label>
        <Textarea
          id="mentor-q"
          value={text}
          maxLength={2000}
          rows={3}
          className="min-h-24 text-[16px]"
          placeholder={waiting ? "Waiting for the reply…" : t("aiMentor.placeholder")}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(text);
            }
          }}
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <p className="text-[13px] text-ink-secondary sm:text-[14px]">Enter to send · Shift+Enter for a new line</p>
          <Button type="submit" size="primary" className="min-h-12 w-full sm:w-auto sm:px-7" disabled={pending || waiting || text.trim().length < 2}>
            {pending ? "Sending…" : waiting ? "Waiting for the reply" : t("aiMentor.send")}
          </Button>
        </div>
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-[14px] text-ink" : "text-[14px] text-danger-text"}>
            {msg.text}
          </p>
        )}
      </form>
    </div>
  );
}
