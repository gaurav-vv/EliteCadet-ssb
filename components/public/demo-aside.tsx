import Image from "next/image";
import { Check } from "lucide-react";
import demoPhoto from "@/public/images/landing/demo-call.jpg";
import { StepCircle } from "@/components/ui/step-circle";

const covers = [
  { title: "The five SSB days", text: "How practice, feedback and progress work for a student." },
  { title: "Mentor sessions", text: "How mentors run sessions and review their mentees' work." },
  { title: "Running an academy", text: "How students, batches and mentors are organised, with reports." },
];
const steps = [
  { title: "Send your request", text: "It takes a minute." },
  { title: "We get in touch", text: "We use the email you give us." },
  { title: "See the platform", text: "A walk through, with your questions answered." },
];

// The request-demo page's left column: what a demo covers and what happens next.
export function DemoAside() {
  return (
    <div className="flex flex-col gap-7">
      <div>
        <p className="eyebrow">Request a demo</p>
        <h1 className="mt-3 text-[1.9rem] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-4xl lg:text-[2.6rem]">See how EliteCadet can help</h1>
        <p className="mt-3 max-w-[32rem] text-base leading-relaxed text-ink-secondary sm:text-lg">Tell us a little about yourself and we&apos;ll walk you through the platform.</p>
      </div>
      <div>
        <p className="label-muted">What a demo covers</p>
        <ul className="mt-3.5 flex flex-col gap-3.5">
          {covers.map(({ title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span aria-hidden="true" className="mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-full bg-brand-accent text-white">
                <Check className="size-3" strokeWidth={3} />
              </span>
              <div>
                <p className="text-base font-bold text-ink">{title}</p>
                <p className="mt-0.5 text-[0.90625rem] leading-relaxed text-ink-secondary">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="label-muted">What happens next</p>
        <ol className="mt-4 flex flex-col gap-4">
          {steps.map(({ title, text }, i) => (
            <li key={title} className="flex items-start gap-3.5">
              <StepCircle size="lg" tone={i === 0 ? "first" : "default"}>{i + 1}</StepCircle>
              <div>
                <p className="text-[1.0625rem] font-bold text-ink">{title}</p>
                <p className="mt-0.5 text-[0.9375rem] leading-relaxed text-ink-secondary">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <Image src={demoPhoto} alt="A mentor smiling on a video call with students" sizes="(min-width: 1024px) 540px, 100vw" className="h-[150px] w-full rounded-xl object-cover sm:h-[190px]" />
    </div>
  );
}
