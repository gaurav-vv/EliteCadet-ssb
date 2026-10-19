"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addLessonAction, addModuleAction } from "@/lib/actions/courses";
import { safeAction } from "@/lib/utils/safe-action";

// "Add module" / "Add lesson": one title field, then straight into editing.
export function AddItem({ kind, parentId, label }: { kind: "module" | "lesson"; parentId: string; label: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const r = await safeAction(kind === "module" ? addModuleAction(parentId, title) : addLessonAction(parentId, title));
    setPending(false);
    if (!r.ok) return setError(r.error?.message ?? "We couldn't add that.");
    setTitle("");
    setError(null);
    if (kind === "lesson" && r.data && "id" in (r.data as object)) router.push(`/admin/courses/lessons/${(r.data as { id: string }).id}`);
    else router.refresh();
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <Input aria-label={label} placeholder={label} value={title} onChange={(e) => setTitle(e.target.value)} className="min-h-11 max-w-sm" />
      <Button type="submit" variant="outline" disabled={pending || !title.trim()} className="min-h-11">Add</Button>
      {error && <p role="alert" className="text-[13px] text-danger-text">{error}</p>}
    </form>
  );
}
