"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, ThumbsDown, ThumbsUp, UserRound } from "lucide-react";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { askAction, escalateAction, rateAction, retryAction } from "@/lib/actions/ai-mentor";
import { translator, type Locale } from "@/lib/i18n/messages";
import type { MentorConversation, MentorMessage } from "@/types/ai-mentor";

const FROM: Record<MentorMessage["evidence"][number]["from"], string> = { lesson: "Lesson", your_progress: "Your progress", your_plan: "Your plan" };
const STARTERS = ["aiMentor.starter1", "aiMentor.starter2", "aiMentor.starter3"] as const;

type Result = { ok: boolean; error?: { message: string } };

function Why({ m }: { m: MentorMessage }) {
  const [open, setOpen] = useState(false);
  if (m.sources.length === 0 && m.evidence.length === 0) return <p className="text-[12px] text-ink-secondary">No approved lesson or record was used for this reply.</p>;
  return (
    <div className="flex flex-col gap-2">
      <button type="button" className="w-fit text-[13px] text-brand-accent hover:underline" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? "Hide why" : "Why? Show the evidence"}
      </button>
      {open && (
        <div className="flex flex-col gap-2 rounded-control border border-hairline px-4 py-3 text-[13px]">
          {m.evidence.length > 0 && (
            <ul className="flex flex-col gap-1">
              {m.evidence.map((e, i) => (
                <li key={i} className="text-ink">
                  <span className="text-ink-secondary">{FROM[e.from]}: </span>
                  {e.statement}
                </li>
              ))}
            </ul>
          )}
          {m.sources.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="text-ink-secondary">Approved lessons used</span>
              {m.sources.map((s) => (
                <Link key={s.id} href={`/student/learn/${s.courseSlug}/${s.lessonId}`} className="w-fit text-brand-accent hover:underline">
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
      <div role="status" className="glass-regular flex items-center gap-2 rounded-card px-5 py-4 text-sm text-ink-secondary">
        <Sparkles aria-hidden="true" size={16} />
        Looking through the approved lessons and your progress…
      </div>
    );
  }
  if (m.status === "failed") {
    return (
      <div className="glass-regular flex flex-wrap items-center gap-3 rounded-card px-5 py-4 text-sm">
        <span className="text-ink-secondary">I couldn&apos;t answer just now. Your question is saved.</span>
        <Button type="button" variant="outline" className="min-h-11" disabled={pending} onClick={() => onAct(() => retryAction(m.id))}>
          Try again
        </Button>
      </div>
    );
  }
  return (
    <article className="glass-regular flex flex-col gap-3 rounded-card px-5 py-4" aria-label="AI Mentor reply">
      <p className="inline-flex items-center gap-1.5 text-[12px] text-ink-secondary">
        <Sparkles aria-hidden="true" size={14} />
        {label}
      </p>
      <p className="text-[15px] whitespace-pre-wrap text-ink">{m.body}</p>
      <Why m={m} />
      {m.escalateSuggested && !m.escalated && <p className="text-[13px] text-ink">This is one for your mentor{m.escalateReason ? ` (${m.escalateReason})` : ""}. You can send them your question.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-ink-secondary">Helpful?</span>
        <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Helpful" aria-pressed={m.helpful === true} disabled={pending} onClick={() => onAct(() => rateAction(m.id, true))}>
          <ThumbsUp aria-hidden="true" size={16} className={m.helpful === true ? "text-brand-accent" : undefined} />
        </Button>
        <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Not helpful" aria-pressed={m.helpful === false} disabled={pending} onClick={() => onAct(() => rateAction(m.id, false))}>
          <ThumbsDown aria-hidden="true" size={16} className={m.helpful === false ? "text-brand-accent" : undefined} />
        </Button>
        {m.escalated ? (
          <span className="text-[13px] text-ink-secondary">Sent to your mentor</span>
        ) : (
          <Button type="button" variant={m.escalateSuggested ? "default" : "outline"} className="min-h-11" disabled={pending} onClick={() => onAct(() => escalateAction(m.id), "Sent to your mentor. Their answer will appear here.")}>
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
    <div className="flex flex-col gap-4">
      <PendingRefresh active={waiting} intervalMs={2000} maxMs={120_000} />
      {messages.length === 0 ? (
        <div className="glass-regular flex flex-col items-center gap-3 rounded-card px-6 py-8 text-center">
          <Sparkles aria-hidden="true" size={20} className="text-ink-secondary" />
          <p className="text-[14px] font-semibold text-ink">{t("aiMentor.emptyTitle")}</p>
          <p className="text-[13px] text-ink-secondary">{t("aiMentor.emptyBody")}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {STARTERS.map((k) => (
              <Button key={k} type="button" variant="outline" className="min-h-11 rounded-pill text-[13px]" disabled={pending} onClick={() => void send(t(k))}>
                {t(k)}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Conversation">
          {messages.map((m) => (
            <li key={m.id} className={m.role === "student" ? "flex justify-end" : undefined}>
              {m.role === "student" ? (
                <p className="max-w-[85%] rounded-card border border-hairline px-4 py-3 text-[15px] whitespace-pre-wrap text-ink">
                  <span className="sr-only">You: </span>
                  {m.body}
                </p>
              ) : m.role === "mentor" ? (
                <article className="glass-regular flex flex-col gap-2 rounded-card px-5 py-4" aria-label="Answer from your mentor">
                  <p className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                    <UserRound aria-hidden="true" size={14} />
                    Your mentor
                  </p>
                  <p className="text-[15px] whitespace-pre-wrap text-ink">{m.body}</p>
                </article>
              ) : (
                <AssistantMessage m={m} onAct={(fn, done) => void act(fn, done)} pending={pending} label={t("aiMentor.label")} />
              )}
            </li>
          ))}
        </ol>
      )}
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        <Label htmlFor="mentor-q" className="sr-only">
          Your question
        </Label>
        <Textarea
          id="mentor-q"
          value={text}
          maxLength={2000}
          rows={3}
          placeholder={waiting ? "Waiting for the reply…" : t("aiMentor.placeholder")}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(text);
            }
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-ink-secondary">Enter to send · Shift+Enter for a new line</p>
          <Button type="submit" className="min-h-11" disabled={pending || waiting || text.trim().length < 2}>
            {pending ? "Sending…" : t("aiMentor.send")}
          </Button>
        </div>
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-[13px] text-ink" : "text-[13px] text-danger-text"}>
            {msg.text}
          </p>
        )}
      </form>
    </div>
  );
}
