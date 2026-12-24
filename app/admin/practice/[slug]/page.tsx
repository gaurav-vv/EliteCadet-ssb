import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PracticeItemForm } from "@/components/admin/practice/item-form";
import { PracticeItemList } from "@/components/admin/practice/item-list";
import { TimerForm } from "@/components/admin/practice/timer-form";
import { isPsychologyTest } from "@/lib/practice/activities";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { BackLink, PageTitle } from "@/components/admin/people/people-parts";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { getBankAdmin } from "@/lib/server/practice/service";

export const metadata: Metadata = { title: "Practice Bank" };

export default async function PracticeBankPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getBankAdmin(slug);
  if (!result.ok && result.error?.code === "not_found") notFound();

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <BackLink href="/admin/practice">Practice banks</BackLink>
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this bank. Please try again."
          }
        />
      ) : (
        <>
          <PageTitle
            eyebrow="Practice bank"
            title={result.data.bank.title}
            sub={`${result.data.bank.active} questions students see${result.data.bank.inactive ? `, ${result.data.bank.inactive} hidden` : ""}. Hiding a question keeps students' saved answers.`}
          />
          {isPsychologyTest(slug) && (
            <Section id="timer" eyebrow="Timer" title="Time per question">
              <TimerForm
                test={slug}
                current={result.data.bank.timing ?? null}
              />
            </Section>
          )}
          <Section id="add" eyebrow="Add" title="Add a question">
            <PracticeItemForm slug={slug} kind={result.data.bank.kind} />
          </Section>
          <Section
            id="items"
            eyebrow="Questions"
            title="In the order students see them"
          >
            {result.data.items.length === 0 ? (
              <p className="text-[15px] text-ink-secondary">
                No questions yet. Add the first one above.
              </p>
            ) : (
              <PracticeItemList
                slug={slug}
                kind={result.data.bank.kind}
                items={result.data.items}
              />
            )}
          </Section>
        </>
      )}
    </div>
  );
}
