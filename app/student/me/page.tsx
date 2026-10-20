import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { PageSection } from "@/components/ui/page-section";

export const metadata: Metadata = { title: "Me" };

const ROWS = [
  { href: "/student/roadmap", title: "Your plan", note: "Your stage, focus areas and how to split your daily time." },
  { href: "/student/progress", title: "Progress and readiness", note: "How each area is going, with the evidence behind it." },
  { href: "/student/assessments", title: "Assessments", note: "Work your mentor set, and their reviews." },
  { href: "/student/diagnostic", title: "Starting-point check", note: "Your diagnostic, and a re-check once a week." },
  { href: "/student/profile", title: "Profile and preferences", note: "Your entry, target date, language and daily time." },
  { href: "/student/notifications", title: "Notifications", note: "Everything we've told you, in one list." },
];

// Everything about you, in one simple list (2026-10-20).
export default function MePage() {
  return (
    <PageSection headingLevel={1} eyebrow="Me" title="Your preparation" intro="Your plan, your progress and your settings.">
      <ListPanel>
        {ROWS.map((r) => (
          <ListRow key={r.href} href={r.href}>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[15px] font-medium text-ink">{r.title}</span>
              <span className="text-[13px] text-ink-secondary">{r.note}</span>
            </span>
            <ArrowRight aria-hidden="true" size={16} className="shrink-0 text-ink-secondary" />
          </ListRow>
        ))}
      </ListPanel>
    </PageSection>
  );
}
