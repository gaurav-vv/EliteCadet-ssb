import type { Metadata } from "next";
import { LibraryList } from "@/components/content/library-view";
import { SectionLinks } from "@/components/ui/section-links";
import { CONTENT_LINKS } from "@/lib/academy/sections";

export const metadata: Metadata = { title: "Library" };

export default async function AcademyLibraryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <LibraryList basePath="/academy/library" rawParams={await searchParams} subtitle="Material the platform has published for your academy." eyebrow="Content" nav={<SectionLinks label="Content" links={CONTENT_LINKS} current="/academy/library" />} />;
}
