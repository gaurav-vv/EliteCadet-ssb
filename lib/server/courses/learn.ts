// Learning (T106): published courses for every signed-in user; completions
// for students, pinned to the version they read (FR-CONT-01).

import { getActor } from "@/lib/server/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { mapDbError, type ServiceResult } from "@/lib/server/users/service";
import { isUuid } from "@/lib/server/users/validation";
import { COMPETENCIES, type Competency, type LearnCourse, type LearnCourseSummary, type LearnLesson, type LearnLessonRow } from "@/types/courses";

type Row = Record<string, unknown>;
const NOT_FOUND = "That lesson isn't available.";
const str = (v: unknown) => (typeof v === "string" ? v : "");
const competency = (v: unknown) => (str(v) in COMPETENCIES ? v : "general") as Competency;

interface LessonTree {
  id: string;
  publishedVersionId: string | null;
  title: string;
  format: "text" | "video";
  durationMinutes: number | null;
}

const COURSE_SELECT = "slug, title, summary, competency, position, modules:course_modules(title, position, lessons(id, position, published_version_id, published:lesson_versions!lessons_published_version(title, format, duration_minutes)))";

function lessonsOf(course: Row): { title: string; lessons: LessonTree[] }[] {
  return ((Array.isArray(course.modules) ? course.modules : []) as Row[])
    .sort((a, b) => Number(a.position) - Number(b.position))
    .map((m) => ({
      title: str(m.title),
      lessons: ((Array.isArray(m.lessons) ? m.lessons : []) as Row[])
        .filter((l) => typeof l.published_version_id === "string")
        .sort((a, b) => Number(a.position) - Number(b.position))
        .map((l) => {
          const p = (Array.isArray(l.published) ? l.published[0] : l.published) as Row | undefined;
          return { id: str(l.id), publishedVersionId: str(l.published_version_id), title: str(p?.title) || "Lesson", format: p?.format === "video" ? "video" : "text", durationMinutes: typeof p?.duration_minutes === "number" ? p.duration_minutes : null } as LessonTree;
        }),
    }))
    .filter((m) => m.lessons.length > 0);
}

async function myProgress(studentId: string | null): Promise<Map<string, string>> {
  if (!studentId) return new Map();
  const supabase = await createClient();
  const { data } = await supabase.from("lesson_progress").select("lesson_id, version_id").eq("student_id", studentId).limit(2000);
  return new Map(((data ?? []) as Row[]).map((r) => [str(r.lesson_id), str(r.version_id)]));
}

const progressOf = (l: LessonTree, done: Map<string, string>): LearnLessonRow["progress"] => (!done.has(l.id) ? "not_started" : done.get(l.id) === l.publishedVersionId ? "done" : "updated");

async function viewer() {
  const a = await getActor();
  return a ? { id: a.id, isStudent: a.profile.role === "student" } : null;
}

export async function listCourses(): Promise<ServiceResult<LearnCourseSummary[]>> {
  const me = await viewer();
  if (!me) return { ok: false, error: { code: "unauthorized", message: "Please sign in again." } };
  const supabase = await createClient();
  const [{ data, error }, done] = await Promise.all([supabase.from("courses").select(COURSE_SELECT).eq("status", "published").order("position"), myProgress(me.isStudent ? me.id : null)]);
  if (error) return mapDbError(error, "We couldn't load courses. Please try again.");
  return {
    ok: true,
    data: ((data ?? []) as Row[]).map((c) => {
      const lessons = lessonsOf(c).flatMap((m) => m.lessons);
      const todo = lessons.map((l, i) => ({ l, number: i + 1 })).filter(({ l }) => progressOf(l, done) !== "done");
      const timed = todo.filter(({ l }) => l.durationMinutes !== null);
      return {
        slug: str(c.slug),
        title: str(c.title),
        summary: str(c.summary),
        competency: competency(c.competency),
        lessons: lessons.length,
        completed: lessons.filter((l) => progressOf(l, done) !== "not_started").length,
        minutesLeft: timed.length > 0 ? timed.reduce((n, { l }) => n + (l.durationMinutes ?? 0), 0) : null,
        next: todo[0] ? { id: todo[0].l.id, title: todo[0].l.title, number: todo[0].number } : null,
      };
    }),
  };
}

export async function getCourse(slug: string): Promise<ServiceResult<LearnCourse>> {
  const me = await viewer();
  if (!me) return { ok: false, error: { code: "unauthorized", message: "Please sign in again." } };
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return { ok: false, error: { code: "not_found", message: "That course isn't available." } };
  const supabase = await createClient();
  const [{ data: c, error }, done] = await Promise.all([supabase.from("courses").select(COURSE_SELECT).eq("slug", slug).eq("status", "published").maybeSingle(), myProgress(me.isStudent ? me.id : null)]);
  if (error) return mapDbError(error, "We couldn't load this course. Please try again.");
  if (!c) return { ok: false, error: { code: "not_found", message: "That course isn't available." } };
  return {
    ok: true,
    data: {
      slug: str(c.slug),
      title: str(c.title),
      summary: str(c.summary),
      competency: competency(c.competency),
      modules: lessonsOf(c).map((m) => ({ title: m.title, lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, durationMinutes: l.durationMinutes, format: l.format, progress: progressOf(l, done) })) })),
    },
  };
}

export async function getLesson(slug: string, lessonId: string): Promise<ServiceResult<LearnLesson>> {
  const course = await getCourse(slug);
  if (!course.ok || !course.data) return course as ServiceResult<never>;
  if (!isUuid(lessonId)) return { ok: false, error: { code: "not_found", message: NOT_FOUND } };
  const flat = course.data.modules.flatMap((m) => m.lessons);
  const at = flat.findIndex((l) => l.id === lessonId);
  if (at === -1) return { ok: false, error: { code: "not_found", message: NOT_FOUND } };
  const supabase = await createClient();
  const { data: l } = await supabase.from("lessons").select("published_version_id").eq("id", lessonId).maybeSingle();
  const { data: v, error } = await supabase.from("lesson_versions").select("version, title, format, body, video_url, duration_minutes").eq("id", str(l?.published_version_id)).maybeSingle();
  if (error) return mapDbError(error, "We couldn't load this lesson. Please try again.");
  if (!v) return { ok: false, error: { code: "not_found", message: NOT_FOUND } };
  return {
    ok: true,
    data: {
      id: lessonId,
      courseSlug: course.data.slug,
      courseTitle: course.data.title,
      title: str(v.title),
      format: v.format === "video" ? "video" : "text",
      body: str(v.body),
      videoUrl: typeof v.video_url === "string" ? v.video_url : null,
      durationMinutes: typeof v.duration_minutes === "number" ? v.duration_minutes : null,
      version: Number(v.version),
      progress: flat[at].progress,
      nextLessonId: flat[at + 1]?.id ?? null,
    },
  };
}

export async function completeLesson(lessonId: string): Promise<ServiceResult<null>> {
  const me = await viewer();
  if (!me || !me.isStudent) return { ok: false, error: { code: "unauthorized", message: "Only a student tracks lesson progress." } };
  if (!isUuid(lessonId)) return { ok: false, error: { code: "not_found", message: NOT_FOUND } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_lesson", { p_lesson: lessonId });
  if (error) return mapDbError(error, "We couldn't save your progress. Please try again.");
  return { ok: true, data: null };
}
