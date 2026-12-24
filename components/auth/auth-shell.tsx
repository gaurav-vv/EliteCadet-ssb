import { CheckCircle2, Info, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import { StepCircle } from "@/components/ui/step-circle";
import "@/styles/t123-public.css";

// Field Manual pieces shared by the log-in, sign-up, password and invite pages
// (T123): a centred white card on the paper ground, its eyebrow → serif
// heading → one sentence header, a quiet note box and the numbered
// "what to do now" list whose first step is the one "do this first" item.

export function AuthPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-surface-base">
      <div className="mx-auto flex w-full max-w-[500px] flex-1 flex-col justify-center px-4 py-7 sm:px-6 sm:py-14">{children}</div>
    </div>
  );
}

export function AuthCard({ children, className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn("flex flex-col gap-5 rounded-panel border border-hairline bg-white px-[18px] py-7 sm:gap-[22px] sm:p-10", className)} {...props}>
      {children}
    </div>
  );
}

export function AuthHeader({ eyebrow, title, id, children }: { eyebrow: string; title: string; id?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      <p className="eyebrow">{eyebrow}</p>
      <h1 id={id} className="text-[26px] leading-tight font-bold text-ink sm:text-[30px]">
        {title}
      </h1>
      {children && <div className="text-[16px] leading-relaxed text-ink-secondary">{children}</div>}
    </div>
  );
}

export function Rule() {
  return <div aria-hidden="true" className="h-px bg-(--rule)" />;
}

const NOTE_ICONS = { info: Info, done: CheckCircle2 } satisfies Record<string, LucideIcon>;

// A quiet note: hairline box on the paper ground with a line icon.
export function AuthNote({ icon = "info", children, role }: { icon?: keyof typeof NOTE_ICONS; children: React.ReactNode; role?: "status" }) {
  const Icon = NOTE_ICONS[icon];
  return (
    <div role={role} className="flex items-start gap-3 rounded-card border border-hairline bg-surface-base px-4 py-3.5 text-[15px] leading-normal text-ink">
      <Icon aria-hidden="true" size={20} className="mt-px shrink-0 text-ink" strokeWidth={1.8} />
      <div>{children}</div>
    </div>
  );
}

export interface ManualStep {
  title: string;
  detail?: string;
  /** Extra content under the step (for example the step's one button). */
  children?: React.ReactNode;
}

// "1 → 2 → 3" for a waiting moment. With `firstIsNow`, step 1 is the warm
// "do this now" card; the rest sit on thin ruled rows.
export function ManualSteps({ label, steps, firstIsNow = true }: { label: string; steps: ManualStep[]; firstIsNow?: boolean }) {
  return (
    <ol aria-label={label} className={cn("flex flex-col", !firstIsNow && "border-t border-(--rule)")}>
      {steps.map((s, i) =>
        i === 0 && firstIsNow ? (
          <li key={s.title} className="do-first flex items-start gap-3.5 p-4 sm:px-5 sm:py-[18px]">
            <StepCircle n={1} tone="first" size="sm" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="eyebrow" data-tone="warm">Do this now</p>
              <p className="text-[16px] font-semibold text-ink">{s.title}</p>
              {s.detail && <p className="text-[15px] leading-normal text-ink-secondary">{s.detail}</p>}
              {s.children}
            </div>
          </li>
        ) : (
          <li
            key={s.title}
            className={cn("flex items-start gap-3.5 px-1 py-4", (!firstIsNow || i < steps.length - 1) && "border-b border-(--rule)", firstIsNow && i === steps.length - 1 && "pb-0")}
          >
            <StepCircle n={i + 1} size="sm" />
            <div className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5">
              <p className={cn("text-[16px] leading-snug text-ink", s.detail && "font-semibold")}>{s.title}</p>
              {s.detail && <p className="text-[15px] leading-normal text-ink-secondary">{s.detail}</p>}
              {s.children}
            </div>
          </li>
        ),
      )}
    </ol>
  );
}
