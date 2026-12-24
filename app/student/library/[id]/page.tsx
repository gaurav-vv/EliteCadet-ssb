import type { Metadata } from "next";
import { MarkDoneButton } from "@/components/progress/mark-done-button";
import { StudentLibraryItem } from "@/components/student/learn/student-library";
import { isContentDone } from "@/lib/server/progress/service";

export const metadata: Metadata = { title: "Library" };

export default async function StudentLibraryItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const done = await isContentDone(id);
  return <StudentLibraryItem id={id} footer={<MarkDoneButton contentId={id} initialDone={done} />} />;
}
