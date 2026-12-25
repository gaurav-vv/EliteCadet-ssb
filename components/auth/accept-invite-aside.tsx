import Image from "next/image";
import mentorsPhoto from "@/public/images/landing/mentors.jpg";
import { StepCircle } from "@/components/ui/step-circle";

const steps = [
  { title: "Choose your password", text: "Tap the button to set it." },
  { title: "Log in", text: "With your email and the new password." },
  { title: "Take your first step", text: "Your home page shows what to do next." },
];

// The accept-invite page's left column: what happens after the invite is accepted.
export function AcceptInviteAside() {
  return (
    <div className="flex flex-col gap-7">
      <div>
        <p className="eyebrow">Welcome</p>
        <p role="heading" aria-level={2} className="mt-3 text-[1.9rem] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-4xl lg:text-[2.6rem]">Your place is ready</p>
        <p className="mt-3 max-w-[32rem] text-base leading-relaxed text-ink-secondary sm:text-lg">You are three short steps from your first practice.</p>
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
      <Image src={mentorsPhoto} alt="A mentor explaining a point during an online session" sizes="(min-width: 1024px) 540px, 100vw" className="h-[150px] w-full rounded-xl object-cover sm:h-[190px]" />
    </div>
  );
}
