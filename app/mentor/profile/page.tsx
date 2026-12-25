import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { MentorProfileForm } from "@/components/mentor/profile-form";
import { getMyMentorProfile } from "@/lib/server/mentor-profile/service";

export const metadata: Metadata = { title: "Profile" };

export default async function MentorProfilePage() {
  const result = await getMyMentorProfile();

  return (
    <div className="field-manual mx-auto flex max-w-[820px] flex-col gap-5 pb-10">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Account</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Profile
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Your name, as your students and academy see it.
        </p>
      </div>
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load your profile. Please try again."} />
      ) : (
        <MentorProfileForm
          initial={{
            fullName: result.data.fullName,
            phone: result.data.phone ?? "",
            specialization: result.data.specialization.join(", "),
            qualifications: result.data.qualifications ?? "",
            bio: result.data.bio ?? "",
          }}
        />
      )}
    </div>
  );
}
