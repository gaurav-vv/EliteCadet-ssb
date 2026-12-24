import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { NotificationList } from "@/components/notifications/notification-list";
import { PageHeader } from "@/components/ui/page-header";
import {
  getMyNotifications,
  PAGE_LIMIT,
} from "@/lib/server/notifications/service";

// Shared by every role's /notifications route: always the caller's own rows.
// `fieldManual` opts a role into the new look (mentor first); the others keep the old one.
export async function NotificationsPage({
  fieldManual = false,
}: {
  fieldManual?: boolean;
}) {
  const result = await getMyNotifications(PAGE_LIMIT);
  return (
    <div
      className={
        fieldManual
          ? "field-manual flex flex-col gap-5 pb-10"
          : "flex flex-col gap-6 pb-10"
      }
    >
      {fieldManual ? (
        <div className="flex flex-col gap-2.5">
          <p className="eyebrow">Account</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            Notifications
          </h1>
          <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
            Updates about your sessions, assessments, feedback and batches.
          </p>
        </div>
      ) : (
        <PageHeader
          title="Notifications"
          subtitle="Updates about your sessions, assessments, feedback and batches."
        />
      )}
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load notifications. Please try again."
          }
        />
      ) : (
        <NotificationList
          initial={result.data.items}
          fieldManual={fieldManual}
        />
      )}
    </div>
  );
}
