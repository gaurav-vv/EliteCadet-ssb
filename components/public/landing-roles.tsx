"use client";

import { useState } from "react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "cn";
import studentsPhoto from "@/public/images/landing/students.jpg";
import mentorsPhoto from "@/public/images/landing/mentors.jpg";
import academicsPhoto from "@/public/images/landing/academics.jpg";
import "@/styles/t123-public.css";

type RoleId = "students" | "mentors" | "academics";

const ROLES: {
  id: RoleId;
  tab: string;
  eyebrow: string;
  title: string;
  text: string;
  photo: StaticImageData;
  photoAlt: string;
  points: string[];
  cta: { label: string; href: string };
}[] = [
  {
    id: "students",
    tab: "Students",
    eyebrow: "For students",
    title: "Learn. Practise. Grow.",
    text: "Practise SSB modules, get personalised feedback, and attend live sessions with mentors.",
    photo: studentsPhoto,
    photoAlt: "A student taking notes beside a laptop",
    points: ["Live mentor sessions", "Structured SSB practice", "Personalised feedback", "Track your progress"],
    cta: { label: "Sign up as a student", href: "/signup" },
  },
  {
    id: "mentors",
    tab: "Mentors",
    eyebrow: "For mentors",
    title: "Guide. Inspire. Make an impact.",
    text: "Share your experience, run live sessions, and help the next generation of defence leaders.",
    photo: mentorsPhoto,
    photoAlt: "A mentor explaining a point during an online session",
    points: ["Host 1-on-1 and group sessions", "Structured resources", "Track each mentee's progress", "Join through your academy"],
    cta: { label: "Join as a mentor", href: "/request-demo?interest=mentor" },
  },
  {
    id: "academics",
    tab: "Academies",
    eyebrow: "For academies",
    title: "Empower your institution",
    text: "Give your students expert mentorship, structured preparation and measurable progress.",
    photo: academicsPhoto,
    photoAlt: "A defence academy building with the national flag",
    points: ["Onboard your institution", "Manage students and mentors", "Performance reports", "Batches that fit your programme"],
    cta: { label: "Set up your academy", href: "/signup?as=academy" },
  },
];

// "Who it is for": three role cards side by side on wider screens; on a phone a
// three-way switch shows one card at a time so the page stays short.
export function LandingRoles() {
  const [shown, setShown] = useState<RoleId>("students");
  return (
    <>
      <div role="group" aria-label="Choose a role" className="mt-1 grid grid-cols-3 overflow-hidden rounded-control border border-hairline bg-white md:hidden">
        {ROLES.map((r, i) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={shown === r.id}
            aria-controls={r.id}
            onClick={() => setShown(r.id)}
            className={cn("role-switch-btn min-h-12 text-[15px] font-semibold", i > 0 && "border-l border-hairline")}
          >
            {r.tab}
          </button>
        ))}
      </div>
      <div className="grid items-stretch gap-6 md:grid-cols-3">
        {ROLES.map((r) => (
          <article
            key={r.id}
            id={r.id}
            aria-labelledby={`${r.id}-title`}
            className={cn("scroll-mt-20 flex-col overflow-hidden rounded-panel border border-hairline bg-white", shown === r.id ? "flex" : "hidden md:flex")}
          >
            <div className="relative h-[180px] md:h-[190px]">
              <Image src={r.photo} alt={r.photoAlt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" />
            </div>
            <div className="flex flex-1 flex-col gap-3 px-4 pt-5 pb-4 sm:px-[26px] sm:pt-[26px] sm:pb-[22px]">
              <p className="eyebrow">{r.eyebrow}</p>
              <h3 id={`${r.id}-title`} className="font-[family-name:var(--font-serif)] text-[21px] leading-snug font-bold text-ink sm:text-[23px]">
                {r.title}
              </h3>
              <p className="text-[15px] leading-relaxed text-ink-secondary">{r.text}</p>
              <ul className="mt-1 flex-1 border-b border-(--rule) text-[15px] text-ink">
                {r.points.map((p) => (
                  <li key={p} className="flex items-center gap-2.5 border-t border-(--rule) py-3">
                    <Check aria-hidden="true" size={16} strokeWidth={2.2} className="shrink-0 text-brand-accent" />
                    {p}
                  </li>
                ))}
              </ul>
              <Link href={r.cta.href} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[15px] font-semibold text-brand-accent hover:underline">
                {r.cta.label}
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
