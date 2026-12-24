import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const { next, reason } = await searchParams;
  return (
    <AuthPage>
      <LoginForm redirectTo={next} reason={reason} />
    </AuthPage>
  );
}
