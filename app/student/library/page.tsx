import type { Metadata } from "next";
import { StudentLibraryList } from "@/components/student/learn/student-library";

export const metadata: Metadata = { title: "Library" };

export default async function StudentLibraryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <StudentLibraryList rawParams={await searchParams} />;
}
