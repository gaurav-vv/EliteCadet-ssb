import type { Metadata } from "next";
import { LoginAside } from "@/components/auth/login-aside";
import { LoginForm } from "@/components/auth/login-form";
import { FlashToast } from "@/components/shared/flash-toast";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const { next, reason } = await searchParams;
  // The aside comes first in the page (its h1 leads), but on phones the form is shown first.
  return (
    <div className="field-manual mx-auto grid w-full max-w-[1180px] flex-1 items-start gap-10 px-5 py-8 sm:px-7 lg:grid-cols-[1fr_1.02fr] lg:gap-16 lg:py-16">
      <div className="order-2 lg:order-1">
        <LoginAside />
      </div>
      <div className="order-1 lg:order-2">
        <LoginForm redirectTo={next} reason={reason} />
      </div>
      <FlashToast />
    </div>
  );
}
