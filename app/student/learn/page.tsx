import type { Metadata } from "next";
import { LearnHome } from "@/components/student/learn-home";
import { listCourses } from "@/lib/server/courses/learn";
import { getMyReadiness } from "@/lib/server/readiness/service";

export const metadata: Metadata = { title: "Learn" };

// Learn = the next lesson, lessons per area next to how the student stands, every course, and
// everything else to read, in one place (2026-10-20; redrawn T123). Each block loads on its own:
// readiness failing never hides the courses.
export default async function LearnPage() {
  const [courses, readiness] = await Promise.all([listCourses(), getMyReadiness(new Date().toISOString())]);
  return <LearnHome courses={courses.ok ? courses.data : undefined} error={courses.error?.message} readiness={readiness.ok && readiness.data ? readiness.data : null} />;
}
