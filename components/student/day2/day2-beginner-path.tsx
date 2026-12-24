import { StepCircle } from "@/components/ui/step-circle";
import { panelClass } from "@/components/student/resources/resource-ui";

// "New to Day 2?" — the route every test page follows (Learn → Practise → Get
// feedback), as three numbered steps. Informational: the route itself is walked
// on each test's page once a test is picked.
const ROUTE = [
  { label: "Learn", hint: "how the test works" },
  { label: "Practise", hint: "timed sets and simulators" },
  { label: "Get feedback", hint: "have an attempt reviewed" },
];

export function Day2BeginnerPath() {
  return (
    <section aria-labelledby="new-to-day2-heading" className={`${panelClass} flex flex-col gap-2 px-4 pt-4 pb-1 sm:gap-3 sm:px-7 sm:py-6`}>
      <h2 id="new-to-day2-heading" className="label-muted">
        New to Day 2?
      </h2>
      <p className="hidden text-[15px] text-ink-secondary sm:block">Work through each test in three steps.</p>
      <ol className="ruled">
        {ROUTE.map((step, i) => (
          <li key={step.label} className="flex min-h-12 flex-wrap items-center gap-x-3.5 gap-y-0.5 py-1.5">
            <StepCircle n={i + 1} size="sm" />
            <span className="text-[15px] font-semibold text-ink sm:text-[16px]">{step.label}</span>
            <span className="text-[14px] text-ink-secondary">{step.hint}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
