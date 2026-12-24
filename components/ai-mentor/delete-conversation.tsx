"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { deleteConversationAction } from "@/lib/actions/ai-mentor";

export function DeleteConversation({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function remove() {
    setPending(true);
    const r = await deleteConversationAction(id).catch(() => ({ ok: false as const, error: { message: "We couldn't reach the server. Please try again." } }));
    setPending(false);
    if (!r.ok) return setError(r.error?.message ?? "We couldn't delete it. Please try again.");
    setOpen(false);
    router.push("/student/mentor");
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="min-h-11">
          Delete conversation
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-panel sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Delete this conversation?</DialogTitle>
          <DialogDescription>It is removed for good, including any question you sent to your mentor from it.</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-[13px] text-danger-text">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setOpen(false)} disabled={pending}>
            Keep it
          </Button>
          <Button type="button" className="min-h-11" onClick={() => void remove()} disabled={pending}>
            {pending ? "Deleting…" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
