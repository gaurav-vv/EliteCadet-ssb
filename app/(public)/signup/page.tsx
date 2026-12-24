import type { Metadata } from "next";
import { SignupAside } from "@/components/auth/signup-aside";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = { title: "Get Started" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const { as } = await searchParams;
  // The aside comes first in the page (its h1 leads), but on phones the form is shown first.
  return (
    <div className="field-manual mx-auto grid w-full max-w-[1180px] flex-1 items-start gap-10 px-5 py-8 sm:px-7 lg:grid-cols-[1fr_1.02fr] lg:gap-16 lg:py-16">
      <div className="order-2 lg:order-1">
        <SignupAside />
      </div>
      <div className="order-1 lg:order-2">
        <SignupForm initialRole={as === "academy" ? "academy_admin" : "student"} />
      </div>
    </div>
  );
}
