import type { Metadata } from "next";
import Link from "next/link";
import { Link2Off, MailOpen } from "lucide-react";
import { AcceptInviteAside } from "@/components/auth/accept-invite-aside";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Accept your invite", robots: { index: false, follow: false } };

// Landing page for an invite link an admin shared by hand (no email). Opening
// it uses nothing: chat apps open links to build previews, so the one-time
// token is only verified when the person taps the button (/auth/callback).
export default async function AcceptInvitePage({ searchParams }: { searchParams: Promise<{ token_hash?: string }> }) {
  const { token_hash: tokenHash } = await searchParams;
  const valid = typeof tokenHash === "string" && /^[A-Za-z0-9_-]{20,200}$/.test(tokenHash);
  // The card holds the page's h1 (it differs by state); the aside's heading is a level-2 role heading.
  return (
    <div className="field-manual mx-auto grid w-full max-w-[1180px] flex-1 items-start gap-10 px-5 py-8 sm:px-7 lg:grid-cols-[1fr_1.02fr] lg:gap-16 lg:py-16">
      <div className="order-2 lg:order-1">
        <AcceptInviteAside />
      </div>
      <div className="order-1 lg:order-2">
        <div className="glass-regular flex flex-col items-start gap-3 px-5 py-8 sm:px-9 sm:py-10">
          {valid ? (
            <>
              <MailOpen aria-hidden="true" className="size-9 text-brand-accent" />
              <p className="eyebrow">Invite</p>
              <h1 className="-mt-1 text-[26px] font-bold text-ink sm:text-[30px]">You&apos;ve been invited to EliteCadet</h1>
              <p className="text-[15.5px] leading-relaxed text-ink-secondary">Tap below to choose your password. The link works once and expires an hour after it was made.</p>
              <Button asChild className="mt-2 h-12 w-full text-base">
                {/* A plain <a>, not <Link>: nothing may prefetch the one-time link. */}
                <a href={`/auth/callback?token_hash=${encodeURIComponent(tokenHash)}&type=recovery&next=/reset-password`}>Set my password</a>
              </Button>
            </>
          ) : (
            <>
              <Link2Off aria-hidden="true" className="size-9 text-brand-accent" />
              <h1 className="text-[1.75rem] font-bold text-ink">This invite link is incomplete</h1>
              <p className="text-[15.5px] leading-relaxed text-ink-secondary">Ask whoever invited you to send the link again, and open the whole link.</p>
              <Button asChild variant="outline" className="mt-2">
                <Link href="/login">Go to log in</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
