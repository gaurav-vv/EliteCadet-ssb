import type { Metadata } from "next";
import { ForgotPasswordAside } from "@/components/auth/forgot-password-aside";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Reset Password" };

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams;
  // The aside's h1 leads; on phones the form is shown first.
  return (
    <div className="field-manual mx-auto grid w-full max-w-[1180px] flex-1 items-start gap-10 px-5 py-8 sm:px-7 lg:grid-cols-[1fr_1.02fr] lg:gap-16 lg:py-16">
      <div className="order-2 lg:order-1">
        <ForgotPasswordAside />
      </div>
      <div className="order-1 lg:order-2">
        <ForgotPasswordForm reason={reason} />
      </div>
    </div>
  );
}
