import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarCheck, ClipboardList, TrendingUp, Users, type LucideIcon } from "lucide-react";
import { LandingRoles } from "@/components/public/landing-roles";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import heroCadets from "@/public/images/landing/hero-cadets.jpg";

export const metadata: Metadata = {
  title: { absolute: "EliteCadet — SSB Mentorship, Practice & Progress" },
  description:
    "Practise every stage of the SSB, get AI-assisted feedback on your answers, and learn from experienced defence mentors in live sessions.",
};

const benefits: { icon: LucideIcon; label: string }[] = [
  { icon: CalendarCheck, label: "Live 1-on-1 and group sessions" },
  { icon: Users, label: "Experienced defence mentors" },
  { icon: ClipboardList, label: "Structured SSB practice" },
  { icon: TrendingUp, label: "Progress you can track" },
];

// Thin rules between the four benefits: a 2×2 grid on phones, one row from lg.
const BENEFIT_RULES = ["border-r max-lg:border-b", "max-lg:border-b lg:border-r", "border-r", ""];

// What the platform offers — not usage figures. Real platform statistics are
// not published until verified numbers exist (AGENTS.md §2.5, §8).
const highlights = [
  { value: "1-on-1 and group", label: "Live mentor sessions" },
  { value: "5 days", label: "The full SSB, practised day by day" },
  { value: "Mentor-led", label: "Evaluations and feedback" },
  { value: "AI-assisted", label: "Feedback on your written answers" },
];

const steps = [
  { title: "Create your account", description: "Sign up as a student, or set up your academy. Mentors join through their academy." },
  { title: "Practise with guidance", description: "Work through the SSB practice journey and attend live sessions with your mentors." },
  { title: "Track and improve", description: "See your progress, act on feedback, and practise again with clear direction." },
];

const container = "mx-auto w-full max-w-[1200px] px-4 sm:px-8";

export default function LandingPage() {
  return (
    <div className="flex flex-1 flex-col bg-surface-base">
      {/* Hero: photo on top on a phone, beside the copy from tablet up. */}
      <section aria-labelledby="hero-title" className={`${container} grid items-center gap-7 pb-8 md:grid-cols-[minmax(0,11fr)_minmax(0,10fr)] md:gap-14 md:pt-[72px] md:pb-14`}>
        <div className="relative -mx-4 h-[260px] border-b border-hairline sm:-mx-8 md:order-last md:mx-0 md:h-[460px] md:overflow-hidden md:rounded-panel md:border">
          <Image
            src={heroCadets}
            alt="Cadets in dress uniform facing a domed academy building"
            fill
            priority
            sizes="(min-width: 768px) 45vw, 100vw"
            className="object-cover object-[60%_center]"
          />
        </div>
        <div className="flex flex-col gap-3.5 md:gap-[22px]">
          <p className="eyebrow">Mentorship · Practice · Progress</p>
          <h1 id="hero-title" className="text-[31px] leading-[1.2] font-bold text-ink md:text-[42px] lg:text-[50px] lg:leading-[1.15]">
            Your SSB journey, with the right guidance
          </h1>
          <p className="max-w-[520px] text-[16px] leading-relaxed text-ink-secondary md:text-[18px]">
            Practise every stage of the SSB, get AI-assisted feedback on your answers, and learn from experienced defence mentors in live sessions.
          </p>
          <div className="mt-1.5 flex flex-col gap-3.5 sm:flex-row sm:items-center">
            <Button asChild size="primary" className="min-h-13 px-7 text-[17px]">
              <Link href="/signup">
                Get started <ArrowRight aria-hidden="true" size={18} />
              </Link>
            </Button>
            <Button asChild size="primary" variant="outline" className="min-h-13 border-brand-accent bg-white px-6 text-[17px] text-brand-accent">
              <Link href="/request-demo">Request a demo</Link>
            </Button>
          </div>
          <p className="text-center text-[15px] text-ink-secondary sm:text-left">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-brand-accent hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </section>

      <div className={container}>
        <ul aria-label="What you get" className="grid grid-cols-2 rounded-panel border border-hairline bg-white lg:grid-cols-4">
          {benefits.map(({ icon: Icon, label }, i) => (
            <li
              key={label}
              className={`flex flex-col gap-2 border-(--rule) px-3.5 py-4 text-[14px] leading-snug text-ink lg:flex-row lg:items-center lg:gap-3.5 lg:px-6 lg:py-[22px] lg:text-[15px] ${BENEFIT_RULES[i]}`}
            >
              <Icon aria-hidden="true" size={24} strokeWidth={1.6} className="shrink-0 text-ink" />
              {label}
            </li>
          ))}
        </ul>
      </div>

      <section id="who" aria-labelledby="who-title" className={`${container} scroll-mt-20 flex flex-col gap-3.5 pt-12 md:gap-8 md:pt-[88px]`}>
        <div className="flex max-w-[640px] flex-col gap-2.5">
          <p className="label-muted">Who it is for</p>
          <h2 id="who-title" className="text-[24px] leading-snug font-bold text-ink md:text-[32px]">
            One place for students, mentors and academies
          </h2>
          <p className="text-[15px] leading-relaxed text-ink-secondary md:text-[17px]">Each role gets its own simple workspace. Pick the one that fits you.</p>
        </div>
        <LandingRoles />
      </section>

      <section aria-label="What is included" className={`${container} pt-10 md:pt-14`}>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-4 lg:gap-6">
          {highlights.map(({ value, label }) => (
            <li key={value} className="flex flex-col gap-1 border-t border-ink pt-3 lg:gap-1.5 lg:pt-4">
              <span className="font-[family-name:var(--font-serif)] text-[18px] font-bold text-ink lg:text-[22px]">{value}</span>
              <span className="text-[14px] text-ink-secondary lg:text-[15px]">{label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="how-it-works" aria-labelledby="how-title" className={`${container} scroll-mt-20 pt-10 md:pt-[88px]`}>
        <div className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white px-4 py-6 md:gap-7 md:p-10">
          <div className="flex flex-col gap-2.5">
            <p className="label-muted">How it works</p>
            <h2 id="how-title" className="text-[22px] leading-snug font-bold text-ink md:text-[32px]">
              Three steps to start preparing
            </h2>
            <p className="text-[15px] text-ink-secondary md:text-[17px]">No setup to learn. Each day the app shows you the next step.</p>
          </div>
          <ol className="mt-1.5 grid md:mt-0 md:grid-cols-3 md:gap-8">
            {steps.map(({ title, description }, i) => (
              <li key={title} className="flex gap-3.5 border-t border-(--rule) py-4 md:flex-col md:gap-3 md:pt-5 md:pb-0">
                <StepCircle n={i + 1} />
                <div className="flex flex-col gap-1 md:gap-3">
                  <h3 className="text-[16px] font-semibold text-ink md:text-[18px]">
                    <span className="sr-only">Step {i + 1}: </span>
                    {title}
                  </h3>
                  <p className="text-[14px] leading-relaxed text-ink-secondary md:text-[15px]">{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-label="Next steps" className={`${container} grid gap-4 pt-4 pb-12 md:grid-cols-2 md:gap-6 md:pt-8 md:pb-24`}>
        <div className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white px-4 py-[22px] md:gap-3 md:p-8">
          <p className="label-muted">For institutions and students</p>
          <h2 className="text-[20px] font-bold text-ink md:text-[24px]">See it before you decide</h2>
          <p className="text-[15px] leading-relaxed text-ink-secondary">Book a short demo of how EliteCadet supports your institution or your own preparation.</p>
          <Button asChild size="primary" variant="outline" className="mt-1 min-h-12 border-brand-accent bg-white text-brand-accent md:w-fit">
            <Link href="/request-demo">Request a demo</Link>
          </Button>
        </div>
        <div className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white px-4 py-[22px] md:gap-3 md:p-8">
          <p className="label-muted">Already a member</p>
          <h2 className="text-[20px] font-bold text-ink md:text-[24px]">Pick up where you left off</h2>
          <p className="text-[15px] leading-relaxed text-ink-secondary">Log in to see today&apos;s steps, or create a new account to start.</p>
          <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <Button asChild size="primary" variant="outline" className="min-h-12 border-ink bg-white text-ink">
              <Link href="/login">Log in</Link>
            </Button>
            <Link href="/signup" className="inline-flex min-h-11 items-center justify-center text-[15px] font-semibold text-brand-accent hover:underline">
              Create an account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
