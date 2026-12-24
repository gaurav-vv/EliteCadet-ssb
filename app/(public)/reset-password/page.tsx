import type { Metadata } from "next";
import { ResetPasswordAside } from "@/components/auth/reset-password-aside";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = { title: "Set New Password" };

export default function ResetPasswordPage() {
  // The aside's h1 leads; on phones the form is shown first. The form's own h1 appears only in its
  // checking / expired states, where the aside is still the page's context.
  return (
    <div className="field-manual mx-auto grid w-full max-w-[1180px] flex-1 items-start gap-10 px-5 py-8 sm:px-7 lg:grid-cols-[1fr_1.02fr] lg:gap-16 lg:py-16">
      <div className="order-2 lg:order-1">
        <ResetPasswordAside />
      </div>
      <div className="order-1 lg:order-2">
        <ResetPasswordForm />
      </div>
    </div>
  );
}
