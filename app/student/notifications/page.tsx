import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { MeHeader } from "@/components/me/me-header";
import { StudentNotificationList } from "@/components/me/student-notification-list";
import { getMyNotifications, PAGE_LIMIT } from "@/lib/server/notifications/service";

export const metadata: Metadata = { title: "Notifications" };

// Always the caller's own rows (getMyNotifications reads by the signed-in user).
export default async function Page() {
  const result = await getMyNotifications(PAGE_LIMIT);
  return (
    <div className="flex max-w-[860px] flex-col gap-6 pb-10 sm:gap-7">
      <MeHeader back={{ href: "/student/me", label: "Me" }} eyebrow="Me · Notifications" title="Notifications" intro="Updates about your sessions, assessments, feedback and batches. Open one to go straight to it." />
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load notifications. Please try again."} />
      ) : (
        <StudentNotificationList initial={result.data.items} nowIso={new Date().toISOString()} limit={PAGE_LIMIT} />
      )}
    </div>
  );
}
