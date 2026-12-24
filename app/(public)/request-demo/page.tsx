import type { Metadata } from "next";
import Link from "next/link";
import { DemoRequestForm } from "@/components/public/demo-request-form";
import { StepCircle } from "@/components/ui/step-circle";
import { isDemoInterest } from "@/lib/server/demo-requests/validation";

export const metadata: Metadata = { title: "Request a demo" };

const NEXT_STEPS = [
  "You fill in this short form. It takes about a minute.",
  "We contact you at the email you give us to find a time.",
  "We walk you through practice, AI-assisted feedback and mentor tools.",
];

export default async function RequestDemoPage({ searchParams }: { searchParams: Promise<{ interest?: string }> }) {
  const { interest } = await searchParams;
  return (
    <div className="flex flex-1 flex-col bg-surface-base">
      {/* Phone: intro → form → what happens next. Desktop: intro and steps on the left, the form on the right. */}
      <div className="mx-auto grid w-full max-w-[1200px] items-start gap-6 px-4 pt-7 pb-10 sm:px-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:grid-rows-[auto_1fr] md:gap-x-14 md:gap-y-7 md:pt-14 md:pb-20">
        <div className="flex flex-col gap-2 md:gap-3 md:pt-2">
          <p className="eyebrow">Request a demo</p>
          <h1 className="text-[27px] leading-tight font-bold text-ink md:text-[40px] md:leading-[1.2]">See how EliteCadet can help</h1>
          <p className="text-[16px] leading-relaxed text-ink-secondary md:text-[17px]">
            Tell us a little about yourself and we&apos;ll get in touch to walk you through the platform.
          </p>
        </div>

        <div className="md:col-start-2 md:row-span-2 md:row-start-1">
          <DemoRequestForm initialInterest={isDemoInterest(interest) ? interest : "student"} />
        </div>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="demo-next" className="flex flex-col border-t border-ink pt-5">
            <h2 id="demo-next" className="label-muted mb-2">
              What happens next
            </h2>
            <ol>
              {NEXT_STEPS.map((text, i) => (
                <li key={text} className="flex gap-4 border-(--rule) py-3.5 [&:not(:last-child)]:border-b">
                  <StepCircle n={i + 1} size="sm" />
                  <span className="pt-1 text-[15px] leading-normal text-ink">{text}</span>
                </li>
              ))}
            </ol>
          </section>
          <p className="text-[15px] text-ink-secondary">
            Just want to start practising?{" "}
            <Link href="/signup" className="font-semibold text-brand-accent hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
