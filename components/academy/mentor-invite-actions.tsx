"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import {
  createMentorInviteLinkAction,
  resendMentorInviteAction,
  revokeMentorInviteAction,
} from "@/lib/actions/academy-people";

interface MentorInviteActionsProps {
  mentorId: string;
  name: string;
  access: "not_invited" | "invited" | "expired";
}

// Row actions for a mentor who hasn't activated their account. The server
// re-checks the academy and the mentor's state on every call.
export function MentorInviteActions({
  mentorId,
  name,
  access,
}: MentorInviteActionsProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{
    tone: "status" | "alert";
    text: string;
  } | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function send() {
    setPending(true);
    setMessage(null);
    try {
      const result = await resendMentorInviteAction(mentorId);
      setMessage(
        result.ok
          ? {
              tone: "status",
              text: `Invite sent to ${name}. The link expires in 1 hour.`,
            }
          : {
              tone: "alert",
              text:
                result.error?.message ??
                "We couldn't send the invite. Please try again.",
            },
      );
      if (result.ok) router.refresh();
    } catch {
      setMessage({
        tone: "alert",
        text: "We couldn't reach the server. Check your connection and try again.",
      });
    } finally {
      setPending(false);
    }
  }

  // No email needed: the admin shares the link themselves (WhatsApp, SMS).
  async function makeLink() {
    setPending(true);
    setMessage(null);
    setCopied(false);
    try {
      const result = await createMentorInviteLinkAction(mentorId);
      if (result.ok && result.data) setLink(result.data.url);
      else
        setMessage({
          tone: "alert",
          text:
            result.error?.message ??
            "We couldn't create an invite link. Please try again.",
        });
    } catch {
      setMessage({
        tone: "alert",
        text: "We couldn't reach the server. Check your connection and try again.",
      });
    } finally {
      setPending(false);
    }
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setMessage({
        tone: "alert",
        text: "Copy didn't work here. Select the link and copy it by hand.",
      });
    }
  }

  const shareText = link
    ? `You've been invited to be a mentor on EliteCadet. Open this link to set your password (it works once and expires in 1 hour): ${link}`
    : "";

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 border-brand-accent bg-white text-brand-accent"
          onClick={send}
          disabled={pending}
          aria-label={`${access === "not_invited" ? "Send invite to" : "Resend invite to"} ${name}`}
        >
          {pending
            ? "Sending…"
            : access === "not_invited"
              ? "Send invite"
              : "Resend invite"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={makeLink}
          disabled={pending}
          aria-label={`Get an invite link for ${name}`}
        >
          Get invite link
        </Button>
        <ConfirmActionDialog
          triggerLabel={access === "not_invited" ? "Remove" : "Revoke"}
          triggerAriaLabel={`${access === "not_invited" ? "Remove" : "Revoke the invite for"} ${name}`}
          title={
            access === "not_invited"
              ? `Remove ${name}?`
              : `Revoke ${name}'s invite?`
          }
          description={
            access === "not_invited"
              ? "They were added manually and never invited, so their profile is removed from your academy (and from any batches). You can add them again later."
              : "Their invite link stops working right away and their profile is removed from your academy (and from any batches), because they never activated it. You can invite them again later."
          }
          confirmLabel={
            access === "not_invited" ? "Remove mentor" : "Revoke invite"
          }
          destructive
          action={revokeMentorInviteAction.bind(null, mentorId)}
        />
      </div>
      {link && (
        <div className="flex w-full max-w-xs flex-col items-end gap-1.5">
          <label className="sr-only" htmlFor={`invite-link-${mentorId}`}>
            Invite link for {name}
          </label>
          <input
            id={`invite-link-${mentorId}`}
            readOnly
            value={link}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-control border border-hairline bg-white px-2 py-1.5 text-[12px] text-ink"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11"
              onClick={copy}
            >
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button asChild size="sm" variant="outline" className="min-h-11">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Share on WhatsApp
              </a>
            </Button>
          </div>
          <p
            role="status"
            className="text-right text-[12px] text-ink-secondary"
          >
            Send this to {name} yourself. It works once and expires in 1 hour;
            get a new one any time.
          </p>
        </div>
      )}
      {message && (
        <p
          role={message.tone}
          className={
            message.tone === "alert"
              ? "max-w-xs text-right text-[12px] text-danger"
              : "max-w-xs text-right text-[12px] text-ink-secondary"
          }
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
