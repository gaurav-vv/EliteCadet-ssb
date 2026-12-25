import Image from "next/image";
import { Check } from "lucide-react";
import studentsPhoto from "@/public/images/landing/students.jpg";

const steps = [
  { title: "Enter your email", text: "Done: you asked for a reset link." },
  { title: "Open the link we send", text: "Done: you are here." },
  { title: "Choose a new password", text: "Then log in and carry on." },
];

// The reset-password page's left column: where the visitor is in the three reset steps.
export function ResetPasswordAside() {
  return (
    <div className="flex flex-col gap-7">
      <div>
        <p className="eyebrow">Account help</p>
        <h1 className="mt-3 text-[1.9rem] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-4xl lg:text-[2.6rem]">One last step</h1>
        <p className="mt-3 max-w-[32rem] text-base leading-relaxed text-ink-secondary sm:text-lg">Choose a new password and you can log in again.</p>
      </div>
      <div>
        <p className="label-muted">Where you are</p>
        <ol className="mt-4 flex flex-col gap-4">
          {steps.map(({ title, text }, i) => (
            <li key={title} className="flex items-start gap-3.5">
              {i < 2 ? (
                <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-accent text-white">
                  <Check className="size-5" strokeWidth={3} />
                </span>
              ) : (
                <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#e46c0a] font-bold text-white">3</span>
              )}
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
