import type { Metadata } from "next";
import Link from "next/link";
import { ContentForm } from "@/components/admin/content/content-form";

export const metadata: Metadata = { title: "New content" };

export default function NewMyContentPage() {
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <Link
        href="/mentor/content"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ My content
      </Link>
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">My content</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          New content
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Saved as a draft. Publish it, then share it with your batches.
        </p>
      </div>
      <ContentForm mode="mentor" />
    </div>
  );
}
