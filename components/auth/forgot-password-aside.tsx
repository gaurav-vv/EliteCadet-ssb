import Image from "next/image";
import studentsPhoto from "@/public/images/landing/students.jpg";
import { StepCircle } from "@/components/ui/step-circle";

const steps = [
  { title: "Enter your email", text: "The one you signed up with." },
  { title: "Open the link we send", text: "Check your inbox, and your spam folder." },
  { title: "Choose a new password", text: "Then log in and carry on." },
];

// The forgot-password page's left column: the three steps of a reset.
export function ForgotPasswordAside() {
  return (
    <div className="flex flex-col gap-7">
      <div>
        <p className="eyebrow">Account help</p>
        <h1 className="mt-3 text-[1.9rem] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-4xl lg:text-[2.6rem]">Locked out? We&apos;ll get you back in</h1>
        <p className="mt-3 max-w-[32rem] text-base leading-relaxed text-ink-secondary sm:text-lg">Resetting your password takes three short steps.</p>
      </div>
      <div>
        <p className="label-muted">How it works</p>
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
      <Image src={studentsPhoto} alt="A student studying at a desk" sizes="(min-width: 1024px) 540px, 100vw" className="h-[150px] w-full rounded-xl object-cover sm:h-[190px]" />
    </div>
  );
}
