import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarCheck, ChartLine, ClipboardList, MessageSquareText, type LucideIcon } from "lucide-react";
import heroStudents from "@/public/images/landing/hero-students.jpg";
import studentsPhoto from "@/public/images/landing/students.jpg";
import mentorsPhoto from "@/public/images/landing/mentors.jpg";
import academicsPhoto from "@/public/images/landing/academics.jpg";
import { DayRings, ExampleFeedback, ExampleLabel, ExamplePractise, ExampleProgress, HeroPreview } from "@/components/landing/landing-examples";
import { StepCircle } from "@/components/ui/step-circle";

export const metadata: Metadata = {
  title: { absolute: "EliteCadet — SSB Mentorship, Practice & Progress" },
  description:
    "Practise the five SSB days, get feedback from experienced defence mentors, and always know what to do next.",
};

const container = "mx-auto w-full max-w-[1180px] px-5 sm:px-7";

const heroPoints = ["Live mentor sessions", "Feedback on every answer", "The five SSB days"];

const featureStrip: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: CalendarCheck, title: "Live mentor sessions", text: "One-to-one and group" },
  { icon: ClipboardList, title: "Structured practice", text: "The five SSB days" },
  { icon: MessageSquareText, title: "Personal feedback", text: "On every answer" },
  { icon: ChartLine, title: "Progress you can see", text: "Area by area" },
];

const examples = [
  { title: "Practise", text: "Timed practice that feels like the real tests, with your answers saved as you go.", visual: <ExamplePractise /> },
  { title: "Get feedback", text: "Clear notes on what you did well and what to work on, from AI and from your mentor.", visual: <ExampleFeedback /> },
  { title: "See your progress", text: "Your practice streak, activity and readiness, in one honest picture.", visual: <ExampleProgress /> },
];

const roles = [
  {
    id: "students",
    eyebrow: "For students",
    title: "Learn. Practise. Grow.",
    text: "Mentored practice for the five SSB days, with feedback on every answer.",
    points: ["Live mentor sessions", "Practice with AI-assisted feedback", "A plan for each day"],
    cta: { label: "Start as a student", href: "/signup" },
    photo: studentsPhoto,
    alt: "A student taking notes beside a laptop",
  },
  {
    id: "mentors",
    eyebrow: "For mentors",
    title: "Guide. Review. Follow up.",
    text: "Run sessions, review your mentees' work and see who needs you.",
    points: ["Host one-to-one and group sessions", "Review with a clear rubric", "One place for every mentee"],
    cta: { label: "Join as a mentor", href: "/request-demo?interest=mentor" },
    photo: mentorsPhoto,
    alt: "A mentor explaining a point during an online session",
  },
  {
    id: "academics",
    eyebrow: "For academies",
    title: "Run your whole programme.",
    text: "Students, batches and mentors in one platform, with reports.",
    points: ["Onboard students and mentors", "Organise batches and sessions", "See who needs help"],
    cta: { label: "Explore for academies", href: "/signup?as=academy" },
    photo: academicsPhoto,
    alt: "A defence academy building with the national flag",
  },
];

const steps = [
  { title: "Create your account", text: "Sign up as a student, or set up your academy. Mentors join through their academy." },
  { title: "Practise with guidance", text: "Work through the five SSB days and attend live sessions with your mentors." },
  { title: "Track and improve", text: "See where you stand, act on feedback, and practise again with clear direction." },
];

export default function LandingPage() {
  return (
    <div className="field-manual">
      {/* Hero */}
      <section className="py-12 lg:py-20">
        <div className={`${container} grid items-center gap-10 lg:grid-cols-[1fr_1.08fr] lg:gap-16`}>
          <div className="flex flex-col gap-5">
            <p className="site-eyebrow">Mentorship · Practice · Progress</p>
            <h1 className="text-[2.1rem] font-bold leading-[1.12] tracking-[-0.02em] text-[var(--site-navy)] sm:text-5xl lg:text-[3.1rem]">
              Your SSB journey, one clear step at a time
            </h1>
            <p className="max-w-[32rem] text-base leading-relaxed text-[var(--site-muted)] sm:text-lg">
              Practise the five SSB days, get feedback from experienced defence mentors, and always know what to do next.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:gap-3.5">
              <Link href="/request-demo" className="site-btn site-btn-primary min-h-[3.25rem] px-7 text-base">
                Request a demo <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
              <Link href="/signup" className="site-btn site-btn-secondary min-h-[3.25rem] px-7 text-base">
                Sign up free
              </Link>
            </div>
            <ul className="mt-1 flex flex-col gap-2">
              {heroPoints.map((p) => (
                <li key={p} className="flex items-center gap-2.5 text-[0.9375rem] font-semibold text-[var(--site-navy)]">
                  <span aria-hidden="true" className="size-2 rounded-full bg-[var(--brand-accent)]" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-3.5">
            <Image
              src={heroStudents}
              alt="Students in navy blazers walking together in front of a campus building"
              priority
              sizes="(min-width: 1024px) 540px, 100vw"
              className="h-[210px] w-full rounded-[14px] object-cover object-[50%_20%] sm:h-[290px]"
            />
            <HeroPreview />
          </div>
        </div>
      </section>

      {/* Feature strip */}
      <section aria-label="What EliteCadet offers" className="border-y border-[var(--site-line)] bg-white">
        <ul className={`${container} grid grid-cols-2 gap-5 py-6 lg:grid-cols-4 lg:gap-6`}>
          {featureStrip.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-center gap-3.5">
              <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--tint-selected)] text-[var(--brand-accent)]">
                <Icon className="size-5" strokeWidth={1.7} />
              </span>
              <div>
                <p className="text-[0.9375rem] font-bold leading-snug text-[var(--site-navy)]">{title}</p>
                <p className="text-[0.8125rem] text-[var(--site-muted)]">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* The five days */}
      <section className="py-12 lg:py-20">
        <div className={container}>
          <div className="max-w-[40rem]">
            <p className="site-eyebrow">The real SSB, day by day</p>
            <h2 className="mt-2.5 text-[1.75rem] font-bold leading-tight text-[var(--site-navy)] lg:text-4xl">Five days of practice, each one a ring you fill</h2>
            <p className="mt-3 text-base leading-relaxed text-[var(--site-muted)]">
              Work through reporting, psychology, group tasks, the interview and the conference in order, or jump to any day. Your answers are always saved.
            </p>
          </div>
          <div className="mt-8 rounded-[var(--radius-panel)] border border-[var(--site-line)] bg-white p-3 sm:p-8 lg:p-10">
            <div className="sm:hidden">
              <DayRings size={46} compact />
            </div>
            <div className="hidden sm:block">
              <DayRings size={72} />
            </div>
          </div>
          <ExampleLabel>Example progress</ExampleLabel>
        </div>
      </section>

      {/* What you get */}
      <section className="pb-12 lg:pb-20">
        <div className={container}>
          <p className="site-eyebrow">What you get</p>
          <h2 className="mt-2.5 text-[1.75rem] font-bold leading-tight text-[var(--site-navy)] lg:text-4xl">Practise, learn from it, and watch it add up</h2>
          <ul className="mt-8 grid gap-5 lg:grid-cols-3">
            {examples.map(({ title, text, visual }) => (
              <li key={title} className="flex flex-col gap-4 rounded-[var(--radius-panel)] border border-[var(--site-line)] bg-white p-5">
                {visual}
                <div>
                  <h3 className="text-xl font-bold text-[var(--site-navy)]">{title}</h3>
                  <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-[var(--site-muted)]">{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <ExampleLabel>Example screens · not real student data</ExampleLabel>
        </div>
      </section>

      {/* Who it is for */}
      <section className="border-y border-[var(--site-line)] bg-white py-12 lg:py-20">
        <div className={container}>
          <p className="site-eyebrow">Who it is for</p>
          <h2 className="mt-2.5 text-[1.75rem] font-bold leading-tight text-[var(--site-navy)] lg:text-4xl">One platform for the whole preparation</h2>
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {roles.map((r) => (
              <article key={r.id} id={r.id} aria-labelledby={`${r.id}-title`} className="flex scroll-mt-20 flex-col overflow-hidden rounded-[var(--radius-panel)] border border-[var(--site-line)] bg-[var(--surface-base)]">
                <Image src={r.photo} alt={r.alt} sizes="(min-width: 1024px) 380px, 100vw" className="h-[190px] w-full object-cover lg:h-[210px]" />
                <div className="flex flex-1 flex-col gap-3 bg-white p-6">
                  <p className="site-eyebrow">{r.eyebrow}</p>
                  <h3 id={`${r.id}-title`} className="font-serif text-2xl font-bold leading-snug text-[var(--site-navy)]">{r.title}</h3>
                  <p className="text-[0.9375rem] leading-relaxed text-[var(--site-muted)]">{r.text}</p>
                  <ul className="mb-2 flex flex-col">
                    {r.points.map((pt) => (
                      <li key={pt} className="flex items-center gap-2.5 py-1.5 text-[0.9375rem] text-[var(--site-navy)]">
                        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-[var(--brand-accent)]" />
                        {pt}
                      </li>
                    ))}
                  </ul>
                  <Link href={r.cta.href} className="site-btn site-btn-secondary mt-auto">
                    {r.cta.label} <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 py-12 lg:py-20">
        <div className={container}>
          <p className="site-eyebrow">How it works</p>
          <h2 className="mt-2.5 text-[1.75rem] font-bold leading-tight text-[var(--site-navy)] lg:text-4xl">Three steps to start preparing</h2>
          <ol className="mt-8 grid gap-7 lg:grid-cols-3 lg:gap-9">
            {steps.map(({ title, text }, i) => (
              <li key={title} className="flex items-start gap-4">
                <StepCircle size="lg" tone="done">{i + 1}</StepCircle>
                <div>
                  <h3 className="text-lg font-bold text-[var(--site-navy)]">{title}</h3>
                  <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-[var(--site-muted)]">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Closing call to action */}
      <section aria-labelledby="cta-title" className="border-b border-white/10 bg-[var(--site-navy)] text-white">
        <div className={`${container} flex flex-col gap-6 py-12 lg:flex-row lg:items-center lg:justify-between lg:py-14`}>
          <div className="max-w-[40rem]">
            <p className="font-[family-name:var(--font-label)] text-xs font-medium uppercase tracking-[0.14em] text-white/70">Ready when you are</p>
            <h2 id="cta-title" className="mt-2 text-[1.75rem] font-bold leading-tight text-white lg:text-4xl">See how EliteCadet fits your preparation</h2>
            <p className="mt-2.5 text-base leading-relaxed text-white/80">Book a short demo for your academy, or create a student account and start the first day today.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/request-demo" className="site-btn min-h-[3.25rem] bg-white px-7 text-base text-[var(--site-navy)] hover:bg-white/90 focus-visible:outline-white">
              Request a demo
            </Link>
            <Link href="/login" className="site-btn min-h-[3.25rem] border-white/60 px-7 text-base text-white hover:border-white focus-visible:outline-white">
              Log in
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
