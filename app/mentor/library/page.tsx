import type { Metadata } from "next";
import { LibraryList } from "@/components/content/library-view";
import { SectionLinks } from "@/components/ui/section-links";
import { CONTENT_LINKS } from "@/lib/mentor/sections";

export const metadata: Metadata = { title: "Library" };

export default async function MentorLibraryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <LibraryList basePath="/mentor/library" rawParams={await searchParams} subtitle="Material published for mentors — by the platform, your academy or your batches." eyebrow="Content" nav={<SectionLinks label="Content" links={CONTENT_LINKS} current="/mentor/library" />} />;
}
