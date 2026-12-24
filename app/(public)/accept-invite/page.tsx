import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard, AuthHeader, AuthPage, ManualSteps, Rule } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Accept your invite", robots: { index: false, follow: false } };

// Landing page for an invite link an admin shared by hand (no email). Opening
// it uses nothing: chat apps open links to build previews, so the one-time
// token is only verified when the person taps the button (/auth/callback).
export default async function AcceptInvitePage({ searchParams }: { searchParams: Promise<{ token_hash?: string }> }) {
  const { token_hash: tokenHash } = await searchParams;
  const valid = typeof tokenHash === "string" && /^[A-Za-z0-9_-]{20,200}$/.test(tokenHash);
  return (
    <AuthPage>
      <AuthCard>
        {valid ? (
          <>
            <AuthHeader eyebrow="Invite" title="You've been invited to EliteCadet">
              <p>Your account is ready. Two short steps and you&apos;re in.</p>
            </AuthHeader>
            <ManualSteps
              label="Steps"
              steps={[
                {
                  title: "Set your password",
                  detail: "The link works once and expires an hour after it was made.",
                  children: (
                    <Button asChild size="primary" className="mt-2 min-h-13 w-full text-[17px]">
                      {/* A plain <a>, not <Link>: nothing may prefetch the one-time link. */}
                      <a href={`/auth/callback?token_hash=${encodeURIComponent(tokenHash)}&type=recovery&next=/reset-password`}>Set my password</a>
                    </Button>
                  ),
                },
                { title: "Log in", detail: "Use your email and the password you just chose." },
              ]}
            />
            <Rule />
            <p className="text-[14px] leading-relaxed text-ink-secondary">Opening this page doesn&apos;t use up your link. It&apos;s only used when you tap Set my password.</p>
          </>
        ) : (
          <>
            <AuthHeader eyebrow="Invite" title="This invite link is incomplete">
              <p>Part of the link is missing. Chat apps sometimes cut long links short.</p>
            </AuthHeader>
            <ManualSteps
              label="What to do"
              firstIsNow={false}
              steps={[{ title: "Ask whoever invited you to send the link again" }, { title: "Open the whole link, or copy and paste all of it" }]}
            />
            <Button asChild size="primary" className="min-h-12 w-full text-[16px]">
              <Link href="/login">Go to log in</Link>
            </Button>
          </>
        )}
      </AuthCard>
    </AuthPage>
  );
}
