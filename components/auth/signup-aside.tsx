import Image from "next/image";
import studentsPhoto from "@/public/images/landing/students.jpg";
import { StepCircle } from "@/components/ui/step-circle";

const steps = [
  { title: "Create your account", text: "Takes about a minute." },
  { title: "Tell us about your target", text: "Your entry, your SSB date and the time you have each day." },
  { title: "Get today's first step", text: "One clear next step, every day, until the five days are done." },
];

// The sign-up page's left column: what happens after the form (AGENTS.md §7.0 "Home = what to do next").
export function SignupAside() {
  return (
    <div className="flex flex-col gap-7">
      <div>
        <p className="eyebrow">Get started</p>
        <h1 className="mt-3 text-[1.9rem] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-4xl lg:text-[2.6rem]">Start preparing in a few minutes</h1>
        <p className="mt-3 max-w-[32rem] text-base leading-relaxed text-ink-secondary sm:text-lg">Join the five-day SSB practice with feedback and mentors, or set up your academy.</p>
      </div>
      <div>
        <p className="label-muted">What happens next</p>
        <ol className="mt-4 flex flex-col gap-5">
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
      <Image src={studentsPhoto} alt="A student taking notes beside a laptop" sizes="(min-width: 1024px) 540px, 100vw" className="h-[150px] w-full rounded-xl object-cover sm:h-[200px]" />
    </div>
  );
}
