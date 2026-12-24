import type { Metadata } from "next";
import { DemoAside } from "@/components/public/demo-aside";
import { DemoRequestForm } from "@/components/public/demo-request-form";
import { isDemoInterest } from "@/lib/server/demo-requests/validation";

export const metadata: Metadata = { title: "Request a Demo" };

export default async function RequestDemoPage({ searchParams }: { searchParams: Promise<{ interest?: string }> }) {
  const { interest } = await searchParams;
  // The aside's h1 leads; on phones the form is shown first.
  return (
    <div className="field-manual mx-auto grid w-full max-w-[1180px] flex-1 items-start gap-10 px-5 py-8 sm:px-7 lg:grid-cols-[1fr_1.02fr] lg:gap-16 lg:py-16">
      <div className="order-2 lg:order-1">
        <DemoAside />
      </div>
      <div className="order-1 lg:order-2">
        <DemoRequestForm initialInterest={isDemoInterest(interest) ? interest : "student"} />
      </div>
    </div>
  );
}
