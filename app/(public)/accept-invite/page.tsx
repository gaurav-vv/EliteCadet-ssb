import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Accept your invite", robots: { index: false, follow: false } };

// Landing page for an invite link an admin shared by hand (no email). Opening
// it uses nothing: chat apps open links to build previews, so the one-time
// token is only verified when the person taps the button (/auth/callback).
export default async function AcceptInvitePage({ searchParams }: { searchParams: Promise<{ token_hash?: string }> }) {
  const { token_hash: tokenHash } = await searchParams;
  const valid = typeof tokenHash === "string" && /^[A-Za-z0-9_-]{20,200}$/.test(tokenHash);
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-20 sm:px-6">
      <div className="glass-regular flex flex-col items-center gap-3 px-8 py-10 text-center">
        {valid ? (
          <>
            <p className="eyebrow">Invite</p>
            <h1 className="text-[26px] font-bold text-ink">You&apos;ve been invited to EliteCadet</h1>
            <p className="text-sm text-ink-secondary">Tap below to choose your password. The link works once and expires an hour after it was made.</p>
            <Button asChild>
              {/* A plain <a>, not <Link>: nothing may prefetch the one-time link. */}
              <a href={`/auth/callback?token_hash=${encodeURIComponent(tokenHash)}&type=recovery&next=/reset-password`}>Set my password</a>
            </Button>
          </>
        ) : (
          <>
            <h1 className="text-[26px] font-bold text-ink">This invite link is incomplete</h1>
            <p className="text-sm text-ink-secondary">Ask whoever invited you to send the link again, and open the whole link.</p>
            <Button asChild variant="outline" size="sm">
              <Link href="/login">Go to login</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
