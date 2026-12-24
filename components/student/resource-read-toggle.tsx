"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setResourceRead } from "@/lib/student/resource-completion";
import { announceReadChange, useReadSlugs } from "@/components/student/resources/use-read-slugs";
import "@/styles/t123-resources.css";

// The article's closing card: "Finished this guide?" → Mark as read (the page's
// one filled button). Once marked, the button turns into a pale outline and the
// library shows the guide as Read; tapping again undoes it.
export function ResourceReadToggle({ slug }: { slug: string }) {
  const isRead = useReadSlugs().includes(slug);

  function toggle() {
    setResourceRead(slug, !isRead);
    announceReadChange();
  }

  return (
    <section
      aria-label="Finish"
      className="flex flex-col gap-3 rounded-panel border border-hairline bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-7 sm:py-6"
    >
      <div className="flex flex-col gap-1">
        <p className="text-[17px] font-semibold text-ink">{isRead ? "Marked as read" : "Finished this guide?"}</p>
        <p className="text-[15px] text-ink-secondary" aria-live="polite">
          {isRead ? "It now shows as Read in the library. Tap again to undo." : "Mark it as read so the library shows your progress."}
        </p>
      </div>
      <Button
        type="button"
        size="primary"
        variant={isRead ? "outline" : "default"}
        aria-pressed={isRead}
        onClick={toggle}
        className={isRead ? "res-read-done min-h-12 w-full sm:w-auto" : "min-h-12 w-full sm:w-auto"}
      >
        {isRead ? (
          <>
            <Check aria-hidden="true" size={16} strokeWidth={2.5} /> Marked as read
          </>
        ) : (
          "Mark as read"
        )}
      </Button>
    </section>
  );
}
