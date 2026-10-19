"use server";

// Course authoring + learning Server Actions — thin entry points.

import { revalidatePath } from "next/cache";
import * as admin from "@/lib/server/courses/admin";
import { completeLesson } from "@/lib/server/courses/learn";

const refresh = () => {
  revalidatePath("/admin/courses", "layout");
  revalidatePath("/student/learn", "layout");
};

export async function saveCourseAction(input: Parameters<typeof admin.saveCourse>[0]) {
  const r = await admin.saveCourse(input);
  if (r.ok) refresh();
  return r;
}
export async function addModuleAction(courseId: string, title: unknown) {
  const r = await admin.addModule(courseId, title);
  if (r.ok) refresh();
  return r;
}
export async function addLessonAction(moduleId: string, title: unknown) {
  const r = await admin.addLesson(moduleId, title);
  if (r.ok) refresh();
  return r;
}
export async function saveDraftAction(versionId: string, input: Parameters<typeof admin.saveDraft>[1]) {
  const r = await admin.saveDraft(versionId, input);
  if (r.ok) refresh();
  return r;
}
export async function newVersionAction(lessonId: string) {
  const r = await admin.newVersion(lessonId);
  if (r.ok) refresh();
  return r;
}
export async function transitionAction(versionId: string, to: unknown, note: unknown) {
  const r = await admin.transition(versionId, to, note);
  if (r.ok) refresh();
  return r;
}
export async function completeLessonAction(lessonId: string) {
  const r = await completeLesson(lessonId);
  if (r.ok) revalidatePath("/student", "layout");
  return r;
}
