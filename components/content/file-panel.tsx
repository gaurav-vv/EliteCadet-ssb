"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import {
  finishUploadAction,
  prepareUploadAction,
  removeFileAction,
} from "@/lib/actions/content-files";
import {
  ACCEPT_ATTRIBUTE,
  FILE_KINDS,
  checkUploadRequest,
  formatBytes,
  kindFromMime,
} from "@/lib/server/content/files";
import { createClient } from "@/lib/supabase/client";
import { safeAction } from "@/lib/utils/safe-action";

type Phase =
  | { kind: "idle" }
  | { kind: "busy"; step: string }
  | { kind: "error"; message: string }
  | { kind: "done"; message: string };

// Attach or replace an item's file (T093). The server decides the path and
// checks the real file type after the upload; replacing keeps the item and
// who it's shared with.
// `bare`: the mentor page supplies its own panel and heading (Field Manual), so this renders only the contents.
export function FilePanel({
  contentId,
  file,
  canRemove = false,
  bare = false,
}: {
  contentId: string;
  file: { name: string; type: string; size: number } | null;
  canRemove?: boolean;
  bare?: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const busy = phase.kind === "busy";

  async function upload(f: File) {
    const check = checkUploadRequest(f.name, f.size);
    if (!check.ok) return setPhase({ kind: "error", message: check.error });
    setPhase({ kind: "busy", step: "Preparing…" });
    const prepared = await safeAction(
      prepareUploadAction(contentId, f.name, f.size),
    );
    if (!prepared.ok || !prepared.data)
      return setPhase({
        kind: "error",
        message:
          prepared.error?.message ??
          "We couldn't start the upload. Please try again.",
      });
    setPhase({ kind: "busy", step: `Uploading ${formatBytes(f.size)}…` });
    try {
      const { error } = await createClient()
        .storage.from("materials")
        .uploadToSignedUrl(prepared.data.path, prepared.data.token, f, {
          contentType: FILE_KINDS[check.kind].mime,
        });
      if (error)
        return setPhase({
          kind: "error",
          message:
            "The upload didn't finish. Check your connection and try again.",
        });
    } catch {
      return setPhase({
        kind: "error",
        message:
          "The upload didn't finish. Check your connection and try again.",
      });
    }
    setPhase({ kind: "busy", step: "Checking the file…" });
    const finished = await safeAction(
      finishUploadAction(contentId, prepared.data.path, f.name),
    );
    if (!finished.ok || !finished.data)
      return setPhase({
        kind: "error",
        message:
          finished.error?.message ??
          "We couldn't attach the file. Please try again.",
      });
    setPhase({ kind: "done", message: `${finished.data.name} attached.` });
    if (input.current) input.current.value = "";
    router.refresh();
  }

  const kind = file ? kindFromMime(file.type) : null;
  return (
    <section
      aria-labelledby={bare ? undefined : "file-heading"}
      aria-label={bare ? "File" : undefined}
      className={
        bare
          ? "flex flex-col gap-4"
          : "glass-regular flex flex-col gap-4 rounded-card p-6"
      }
    >
      <div className={bare ? "hidden" : undefined}>
        <h2 id="file-heading" className="text-[18px] font-semibold text-ink">
          File
        </h2>
        <p className="text-[13px] text-ink-secondary">
          PDF, Word, PowerPoint, Excel, PNG, JPG, MP3 or MP4, up to 50 MB. Only
          people who can see this item can open it.
        </p>
      </div>
      {file ? (
        <div className="flex flex-wrap items-center gap-3 rounded-control border border-hairline px-4 py-3">
          <FileText
            aria-hidden="true"
            size={18}
            className="text-ink-secondary"
          />
          <span className="min-w-0 flex-1 truncate text-sm text-ink">
            {file.name}
          </span>
          <span className="text-[13px] text-ink-secondary">
            {kind ? FILE_KINDS[kind].label : "File"} · {formatBytes(file.size)}
          </span>
          <a
            href={`/files/${contentId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-sm text-brand-accent hover:underline"
          >
            Open <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      ) : (
        <p className="text-sm text-ink-secondary">No file attached.</p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={input}
          id={`file-${contentId}`}
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
          }}
        />
        <Button
          type="button"
          variant="outline"
          size={bare ? "primary" : undefined}
          className={
            bare ? "border-brand-accent bg-white text-brand-accent" : "min-h-11"
          }
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <Upload aria-hidden="true" size={16} />
          {file ? "Replace file" : "Upload a file"}
        </Button>
        {canRemove && file && (
          <ConfirmActionDialog
            triggerLabel="Delete file"
            title="Delete this file?"
            description="It's removed for good. A published item with nothing else in it is archived."
            confirmLabel="Delete file"
            destructive
            action={removeFileAction.bind(null, contentId)}
          />
        )}
        {phase.kind === "busy" && (
          <p role="status" className="text-[13px] text-ink-secondary">
            {phase.step}
          </p>
        )}
        {phase.kind === "error" && (
          <p role="alert" className="text-[13px] text-danger-text">
            {phase.message}
          </p>
        )}
        {phase.kind === "done" && (
          <p role="status" className="text-[13px] text-ink">
            {phase.message}
          </p>
        )}
      </div>
    </section>
  );
}
