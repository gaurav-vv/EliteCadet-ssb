import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { Fact, Row, Rows } from "@/components/academy/progress/progress-parts";
import { PageTitle } from "@/components/admin/people/people-parts";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { StatusTag } from "@/components/ui/status-tag";
import {
  getContestSupply,
  listBanksAdmin,
  type ContestSupply,
} from "@/lib/server/practice/service";
import { SectionLinks } from "@/components/ui/section-links";
import { CONTENT_LINKS } from "@/lib/admin/sections";

export const metadata: Metadata = { title: "Practice Banks" };

// Super Admin: the question banks behind every student's Practice journey
// (0014). One platform-wide set, shared by every academy.
// Weekly contests take 20 unused questions each and each question is used once
// (0047), so the super admin needs to see how long the contest bank will last.
// Fewer than 4 weeks left is a warning; none left means no contest next week.
function ContestSupplyNote({ supply }: { supply: ContestSupply }) {
  const { weeks, unused, perContest, thisWeekCreated } = supply;
  const tone = weeks === 0 ? "danger" : weeks < 4 ? "warning" : "success";
  const label = `Contest questions left: ${weeks} ${weeks === 1 ? "week" : "weeks"}`;
  const detail =
    weeks === 0
      ? `Only ${unused} unused ${unused === 1 ? "question is" : "questions are"} left and a contest needs ${perContest}, so there will be no weekly contest until you add more to the OIR weekly contest bank.`
      : `${unused} unused questions, ${perContest} per contest${thisWeekCreated ? ", counted after this week's contest" : ", including this week's contest"}.${weeks < 4 ? " Add more to the OIR weekly contest bank soon." : ""}`;
  return (
    <section
      aria-label="Weekly contest questions"
      className="flex flex-col gap-1 rounded-panel border border-hairline bg-white px-5 py-4"
    >
      <StatusTag tone={tone} label={label} />
      <p className="text-sm text-ink-secondary">{detail}</p>
    </section>
  );
}

export default async function PracticeBanksPage() {
  const [result, supply] = await Promise.all([
    listBanksAdmin(),
    getContestSupply(),
  ]);
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <PageTitle
        eyebrow="Content"
        title="Practice banks"
        sub="The questions behind the Practice journey and tests, shared by every academy."
      />
      <SectionLinks
        label="Content"
        links={CONTENT_LINKS}
        current="/admin/practice"
      />
      {supply.ok && supply.data ? (
        <ContestSupplyNote supply={supply.data} />
      ) : (
        <p className="text-sm text-ink-secondary">
          {supply.error?.message ??
            "We couldn't count the contest questions left."}
        </p>
      )}
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load practice banks. Please try again."
          }
        />
      ) : (
        <Section id="banks" eyebrow="Banks" title="All banks">
          <Rows>
            {result.data.map((b) => (
              <Row
                key={b.slug}
                title={b.title}
                sub={b.kind === "mcq" ? "Multiple choice" : "Written answer"}
                href={`/admin/practice/${b.slug}`}
              >
                <Fact label="Questions" value={b.active} />
                {b.inactive > 0 && <Fact label="Hidden" value={b.inactive} />}
              </Row>
            ))}
          </Rows>
        </Section>
      )}
    </div>
  );
}
