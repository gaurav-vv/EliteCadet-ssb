"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/academy/shared/status-badge";
import { LessonBody } from "@/components/courses/lesson-body";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { newVersionAction, saveDraftAction, transitionAction } from "@/lib/actions/courses";
import type { DraftErrors } from "@/lib/courses/content";
import { LESSON_STATES, type LessonVersion } from "@/types/courses";
import type { DashboardTone } from "@/types/academy";
import { safeAction } from "@/lib/utils/safe-action";

const TONE: Record<LessonVersion["state"], DashboardTone> = { draft: "neutral", review: "info", approved: "info", published: "success", deprecated: "neutral", archived: "neutral" };

// The working version of a lesson and every step of its review (PRD §14.4):
// edit only while a draft; send for review; someone else approves or sends
// it back with a reason; publish; later changes start a new version.
export function LessonEditor({ lessonId, version, me, canStartNew }: { lessonId: string; version: LessonVersion; me: string; canStartNew: boolean }) {
  const router = useRouter();
  const editable = version.state === "draft";
  const [v, setV] = useState({ title: version.title, format: version.format, body: version.body, videoUrl: version.videoUrl ?? "", durationMinutes: version.durationMinutes ? String(version.durationMinutes) : "", aiDrafted: version.aiDrafted });
  const [errors, setErrors] = useState<DraftErrors>({});
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const own = version.authorId === me;

  async function run(fn: () => Promise<{ ok: boolean; error?: { message: string }; fieldErrors?: DraftErrors }>, done: string) {
    setPending(true);
    setMsg(null);
    const r = await safeAction(fn());
    setPending(false);
    if (!r.ok) {
      setErrors(r.fieldErrors ?? {});
      return setMsg({ ok: false, text: r.error?.message ?? "That didn't work. Please try again." });
    }
    setErrors({});
    setNote("");
    setMsg({ ok: true, text: done });
    router.refresh();
  }
  const save = () => run(() => saveDraftAction(version.id, v), "Draft saved.");
  const move = (to: string, done: string) => run(() => transitionAction(version.id, to, note), done);

  return (
    <section aria-labelledby="ver-heading" className="glass-regular flex flex-col gap-5 rounded-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="ver-heading" className="text-[18px] font-semibold text-ink">Version {version.version}</h2>
        <StatusBadge label={LESSON_STATES[version.state]} tone={TONE[version.state]} />
      </div>
      <p className="text-[13px] text-ink-secondary">
        Written by {version.authorName ?? "unknown"}{version.aiDrafted ? " · drafted with AI help" : ""}
        {version.approvedByName ? ` · approved by ${version.approvedByName}` : ""}
      </p>

      {editable ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="l-title">Title</Label>
            <Input id="l-title" value={v.title} onChange={(e) => setV((s) => ({ ...s, title: e.target.value }))} className="min-h-11" aria-invalid={errors.title ? true : undefined} />
            {errors.title && <p role="alert" className="text-[13px] text-danger-text">{errors.title}</p>}
          </div>
          <fieldset className="flex flex-wrap gap-4">
            <legend className="mb-1 text-sm font-medium text-ink">Format</legend>
            {(["text", "video"] as const).map((f) => (
              <label key={f} className="flex min-h-11 items-center gap-2 text-sm text-ink">
                <input type="radio" name="format" checked={v.format === f} onChange={() => setV((s) => ({ ...s, format: f }))} className="size-4 accent-[var(--brand-accent)]" />
                {f === "text" ? "Reading" : "Video + notes"}
              </label>
            ))}
          </fieldset>
          {v.format === "video" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="l-video">YouTube or Vimeo link</Label>
              <Input id="l-video" value={v.videoUrl} onChange={(e) => setV((s) => ({ ...s, videoUrl: e.target.value }))} className="min-h-11" aria-invalid={errors.videoUrl ? true : undefined} />
              {errors.videoUrl && <p role="alert" className="text-[13px] text-danger-text">{errors.videoUrl}</p>}
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="l-body">{v.format === "video" ? "Notes under the video" : "Lesson"}</Label>
            <p className="text-[12px] text-ink-secondary">Leave a blank line between paragraphs. Start a line with &quot;## &quot; for a heading or &quot;- &quot; for a list item.</p>
            <Textarea id="l-body" value={v.body} onChange={(e) => setV((s) => ({ ...s, body: e.target.value }))} className="min-h-64 font-mono text-[13px]" aria-invalid={errors.body ? true : undefined} />
            {errors.body && <p role="alert" className="text-[13px] text-danger-text">{errors.body}</p>}
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="l-min">Minutes (optional)</Label>
              <Input id="l-min" inputMode="numeric" value={v.durationMinutes} onChange={(e) => setV((s) => ({ ...s, durationMinutes: e.target.value }))} className="min-h-11 w-32" />
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={v.aiDrafted} onChange={(e) => setV((s) => ({ ...s, aiDrafted: e.target.checked }))} className="size-4 accent-[var(--brand-accent)]" />
              Drafted with AI help
            </label>
          </div>
        </div>
      ) : (
        <div className="rounded-control border border-hairline px-5 py-4">
          <LessonBody title={version.title} format={version.format} body={version.body} videoUrl={version.videoUrl} />
        </div>
      )}

      {(version.state === "review" || version.state === "draft") && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="l-note">{version.state === "review" ? "Review note (required to send back)" : "Note for the reviewer (optional)"}</Label>
          <Textarea id="l-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="min-h-16" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {editable && (
          <>
            <Button type="button" variant="outline" disabled={pending} onClick={() => void save()} className="min-h-11">Save draft</Button>
            <Button type="button" disabled={pending} onClick={() => void run(async () => { const s = await saveDraftAction(version.id, v); return s.ok ? transitionAction(version.id, "review", note) : s; }, "Sent for review.")} className="min-h-11">Send for review</Button>
          </>
        )}
        {version.state === "review" && (
          <>
            <Button type="button" disabled={pending || own} onClick={() => void move("approved", "Approved.")} className="min-h-11">Approve</Button>
            <Button type="button" variant="outline" disabled={pending || !note.trim()} onClick={() => void move("draft", "Sent back to the author.")} className="min-h-11">Request changes</Button>
            {own && <p className="text-[13px] text-ink-secondary">Another reviewer must approve a lesson you wrote.</p>}
          </>
        )}
        {version.state === "approved" && <Button type="button" disabled={pending} onClick={() => void move("published", "Published. Students see this version now.")} className="min-h-11">Publish</Button>}
        {canStartNew && (version.state === "published" || version.state === "archived" || version.state === "deprecated") && (
          <Button type="button" variant="outline" disabled={pending} onClick={() => void run(() => newVersionAction(lessonId), "New draft started.")} className="min-h-11">Edit as a new version</Button>
        )}
        {version.state !== "archived" && version.state !== "deprecated" && (
          <Button type="button" variant="outline" disabled={pending} onClick={() => { if (window.confirm("Archive this version? Students will no longer see it.")) void move("archived", "Archived."); }} className="min-h-11">Archive</Button>
        )}
        {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-[13px] text-ink" : "text-[13px] text-danger-text"}>{msg.text}</p>}
      </div>
    </section>
  );
}
