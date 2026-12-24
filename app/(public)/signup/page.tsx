import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = { title: "Get started" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const { as } = await searchParams;
  return (
    <AuthPage>
      <SignupForm initialRole={as === "academy" ? "academy_admin" : "student"} />
    </AuthPage>
  );
}
