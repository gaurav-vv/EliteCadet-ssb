"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { saveCourseAction } from "@/lib/actions/courses";
import { COMPETENCIES, type AdminCourse } from "@/types/courses";
import { safeAction } from "@/lib/utils/safe-action";

export function CourseForm({ course }: { course?: AdminCourse }) {
  const router = useRouter();
  const [v, setV] = useState({ title: course?.title ?? "", slug: course?.slug ?? "", summary: course?.summary ?? "", competency: course?.competency ?? "general", status: course?.status ?? "draft" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const r = await safeAction(saveCourseAction({ id: course?.id ?? null, ...v }));
    setPending(false);
    if (!r.ok || !r.data) return setMsg({ ok: false, text: r.error?.message ?? "We couldn't save the course." });
    if (!course) router.push(`/admin/courses/${r.data.id}`);
    else {
      setMsg({ ok: true, text: "Saved." });
      router.refresh();
    }
  }
  const id = course?.id ?? "new";
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`c-${id}-title`}>Title</Label>
          <Input id={`c-${id}-title`} value={v.title} onChange={(e) => setV((s) => ({ ...s, title: e.target.value, slug: course ? s.slug : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) }))} className="min-h-11" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`c-${id}-slug`}>Web address</Label>
          <Input id={`c-${id}-slug`} value={v.slug} onChange={(e) => setV((s) => ({ ...s, slug: e.target.value }))} className="min-h-11" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`c-${id}-comp`}>Builds</Label>
          <Select value={v.competency} onValueChange={(x) => setV((s) => ({ ...s, competency: x as typeof s.competency }))}>
            <SelectTrigger id={`c-${id}-comp`} className="min-h-11"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(COMPETENCIES).map(([k, l]) => (
                <SelectItem key={k} value={k}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {course && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`c-${id}-status`}>Status</Label>
            <Select value={v.status} onValueChange={(x) => setV((s) => ({ ...s, status: x as typeof s.status }))}>
              <SelectTrigger id={`c-${id}-status`} className="min-h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft (hidden from students)</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`c-${id}-summary`}>Summary</Label>
        <Textarea id={`c-${id}-summary`} value={v.summary} onChange={(e) => setV((s) => ({ ...s, summary: e.target.value }))} maxLength={500} className="min-h-16" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending} className="min-h-11">{course ? "Save course" : "Create course"}</Button>
        {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-[13px] text-ink" : "text-[13px] text-danger-text"}>{msg.text}</p>}
      </div>
    </form>
  );
}
