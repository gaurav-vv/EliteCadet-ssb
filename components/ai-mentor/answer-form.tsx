"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { answerEscalationAction } from "@/lib/actions/ai-mentor";

export function AnswerForm({ id }: { id: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const r = await answerEscalationAction(id, text).catch(() => ({
      ok: false as const,
      error: {
        message:
          "We couldn't reach the server. Your answer is still here — please try again.",
      },
    }));
    setPending(false);
    if (!r.ok)
      return setError(
        r.error?.message ?? "We couldn't send your answer. Please try again.",
      );
    router.refresh();
  }
  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 border-t border-(--rule) pt-4"
    >
      <Label htmlFor={`ans-${id}`}>Your answer</Label>
      <Textarea
        id={`ans-${id}`}
        rows={4}
        value={text}
        maxLength={4000}
        onChange={(e) => setText(e.target.value)}
        disabled={pending}
      />
      {error && (
        <p role="alert" className="text-[13px] text-danger-text">
          {error}
        </p>
      )}
      <Button
        type="submit"
        size="primary"
        className="w-full sm:ml-auto sm:w-fit"
        disabled={pending || text.trim().length < 3}
      >
        {pending ? "Sending…" : "Send answer"}
      </Button>
    </form>
  );
}
