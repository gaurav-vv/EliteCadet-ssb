"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createAcademyDocumentAction,
  updateAcademyDocumentAction,
} from "@/lib/actions/academy-documents";
import { safeAction } from "@/lib/utils/safe-action";
import {
  CONTENT_AUDIENCES,
  CONTENT_CATEGORIES,
  type ContentRecord,
} from "@/types/content";

const select =
  "min-h-11 rounded-control border border-hairline bg-transparent px-3 text-sm text-ink";

export function DocumentForm({
  doc,
  fieldManual = false,
}: {
  doc?: ContentRecord;
  fieldManual?: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState({
    title: doc?.title ?? "",
    description: doc?.description ?? "",
    category: doc?.category ?? "general",
    targetRole: doc?.targetRole ?? "both",
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const id = doc?.id ?? "new";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setMsg(null);
    const r = doc
      ? await safeAction(updateAcademyDocumentAction(doc.id, v))
      : await safeAction(createAcademyDocumentAction(v));
    setPending(false);
    if (!r.ok)
      return setMsg({
        ok: false,
        text:
          r.error?.message ??
          "We couldn't save the document. Please try again.",
      });
    if (!doc && r.data && "id" in r.data)
      return router.push(`/academy/documents/${r.data.id}`);
    setMsg({ ok: true, text: "Saved." });
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5 sm:col-span-3">
          <Label htmlFor={`d-${id}-title`}>Title</Label>
          <Input
            id={`d-${id}-title`}
            value={v.title}
            maxLength={140}
            onChange={(e) => setV((s) => ({ ...s, title: e.target.value }))}
            className="min-h-11"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`d-${id}-cat`}>Category</Label>
          <select
            id={`d-${id}-cat`}
            className={select}
            value={v.category}
            onChange={(e) =>
              setV((s) => ({
                ...s,
                category: e.target.value as typeof s.category,
              }))
            }
          >
            {Object.entries(CONTENT_CATEGORIES).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`d-${id}-aud`}>For</Label>
          <select
            id={`d-${id}-aud`}
            className={select}
            value={v.targetRole}
            onChange={(e) =>
              setV((s) => ({
                ...s,
                targetRole: e.target.value as typeof s.targetRole,
              }))
            }
          >
            {Object.entries(CONTENT_AUDIENCES).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`d-${id}-desc`}>Description (optional)</Label>
        <Textarea
          id={`d-${id}-desc`}
          rows={2}
          maxLength={500}
          value={v.description}
          onChange={(e) => setV((s) => ({ ...s, description: e.target.value }))}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          size={fieldManual ? "primary" : undefined}
          className="min-h-11"
          disabled={pending || v.title.trim().length < 3}
        >
          {doc
            ? fieldManual
              ? "Save changes"
              : "Save"
            : fieldManual
              ? "Create document"
              : "Create and add a file"}
        </Button>
        {msg && (
          <p
            role={msg.ok ? "status" : "alert"}
            className={
              msg.ok ? "text-[13px] text-ink" : "text-[13px] text-danger-text"
            }
          >
            {msg.text}
          </p>
        )}
      </div>
    </form>
  );
}
