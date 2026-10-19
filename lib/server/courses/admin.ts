// Course authoring and review (T106). Super admin only; every write goes
// through the 0022 functions, which re-check the role, freeze non-draft
// content, enforce "someone else approves" and write the audit log.

import { getActor } from "@/lib/server/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { mapDbError, type ServiceResult } from "@/lib/server/users/service";
import { isUuid } from "@/lib/server/users/validation";
import { validateDraft, type DraftErrors } from "@/lib/courses/content";
import { COMPETENCIES, LESSON_STATES, type AdminCourse, type AdminCourseSummary, type AdminLesson, type AdminLessonRow, type AuditEntry, type Competency, type CourseStatus, type LessonState, type LessonVersion } from "@/types/courses";

type Row = Record<string, unknown>;
const NOT_FOUND = "That course or lesson isn't available.";
const fail = <T>(code: "unauthorized" | "not_found" | "validation_error", message: string): ServiceResult<T> => ({ ok: false, error: { code, message } });
const str = (v: unknown) => (typeof v === "string" ? v : "");
const one = (v: unknown) => (Array.isArray(v) ? (v[0] as Row | undefined) : (v as Row | null | undefined)) ?? undefined;

async function superAdmin() {
  const a = await getActor();
  return a && a.profile.role === "super_admin" ? a : null;
}

// Database refusals carry a plain reason (e.g. "another reviewer must approve
// your own lesson"); pass those through, map anything else.
function explain<T>(error: { code?: string; message?: string } | null, fallback: string): ServiceResult<T> | null {
  if (!error) return null;
  if ((error.code === "23514" || error.code === "42501") && error.message && !/violates|relation|policy|constraint|permission denied/i.test(error.message)) return fail("validation_error", error.message.charAt(0).toUpperCase() + error.message.slice(1) + ".");
  if (error.code === "23514") return fail("validation_error", fallback);
  return mapDbError(error, fallback);
}

export async function listCoursesAdmin(): Promise<ServiceResult<AdminCourseSummary[]>> {
  if (!(await superAdmin())) return fail("unauthorized", "Only a super admin manages courses.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("courses")
    .select("id, slug, title, competency, status, position, modules:course_modules(id, lessons(id, published_version_id, versions:lesson_versions!lesson_versions_lesson_id_fkey(state)))")
    .order("position");
  if (error) return mapDbError(error, "We couldn't load courses. Please try again.");
  return {
    ok: true,
    data: ((data ?? []) as Row[]).map((c) => {
      const modules = (Array.isArray(c.modules) ? c.modules : []) as Row[];
      const lessons = modules.flatMap((m) => (Array.isArray(m.lessons) ? (m.lessons as Row[]) : []));
      return {
        id: str(c.id),
        slug: str(c.slug),
        title: str(c.title),
        competency: (str(c.competency) in COMPETENCIES ? c.competency : "general") as Competency,
        status: (["draft", "published", "archived"].includes(str(c.status)) ? c.status : "draft") as CourseStatus,
        modules: modules.length,
        lessons: lessons.length,
        publishedLessons: lessons.filter((l) => l.published_version_id).length,
        inReview: lessons.filter((l) => ((l.versions as Row[]) ?? []).some((v) => v.state === "review")).length,
      };
    }),
  };
}

export async function getCourseAdmin(id: string): Promise<ServiceResult<AdminCourse>> {
  if (!(await superAdmin())) return fail("unauthorized", "Only a super admin manages courses.");
  if (!isUuid(id)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { data: c, error } = await supabase
    .from("courses")
    .select("id, slug, title, summary, competency, status, modules:course_modules(id, title, position, lessons(id, position, published_version_id, versions:lesson_versions!lesson_versions_lesson_id_fkey(version, state, title)))")
    .eq("id", id)
    .maybeSingle();
  if (error) return mapDbError(error, "We couldn't load this course. Please try again.");
  if (!c) return fail("not_found", NOT_FOUND);
  const modules = ((Array.isArray(c.modules) ? c.modules : []) as Row[])
    .sort((a, b) => Number(a.position) - Number(b.position))
    .map((m) => ({
      id: str(m.id),
      title: str(m.title),
      position: Number(m.position),
      lessons: ((Array.isArray(m.lessons) ? m.lessons : []) as Row[])
        .sort((a, b) => Number(a.position) - Number(b.position))
        .map((l): AdminLessonRow => {
          const versions = ((l.versions as Row[]) ?? []).sort((a, b) => Number(b.version) - Number(a.version));
          const latest = versions[0] ?? {};
          return { id: str(l.id), position: Number(l.position), title: str(latest.title) || "Untitled lesson", latestVersion: Number(latest.version) || 1, latestState: (str(latest.state) in LESSON_STATES ? latest.state : "draft") as LessonState, hasPublished: Boolean(l.published_version_id) };
        }),
    }));
  return { ok: true, data: { id: str(c.id), slug: str(c.slug), title: str(c.title), summary: str(c.summary), competency: (str(c.competency) in COMPETENCIES ? c.competency : "general") as Competency, status: c.status as CourseStatus, modules } };
}

export async function getLessonAdmin(id: string): Promise<ServiceResult<AdminLesson>> {
  if (!(await superAdmin())) return fail("unauthorized", "Only a super admin manages courses.");
  if (!isUuid(id)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { data: l, error } = await supabase
    .from("lessons")
    .select("id, module:course_modules(title, course:courses(id, title)), versions:lesson_versions!lesson_versions_lesson_id_fkey(id, version, state, title, format, body, video_url, duration_minutes, ai_drafted, author_id, updated_at, published_at, author:profiles!lesson_versions_author_id_fkey(full_name), approver:profiles!lesson_versions_approved_by_fkey(full_name))")
    .eq("id", id)
    .maybeSingle();
  if (error) return mapDbError(error, "We couldn't load this lesson. Please try again.");
  if (!l) return fail("not_found", NOT_FOUND);
  const mod = one(l.module);
  const course = one(mod?.course);
  const versions = ((Array.isArray(l.versions) ? l.versions : []) as Row[])
    .map((v): LessonVersion => ({
      id: str(v.id),
      version: Number(v.version),
      state: v.state as LessonState,
      title: str(v.title),
      format: v.format === "video" ? "video" : "text",
      body: str(v.body),
      videoUrl: typeof v.video_url === "string" ? v.video_url : null,
      durationMinutes: typeof v.duration_minutes === "number" ? v.duration_minutes : null,
      aiDrafted: v.ai_drafted === true,
      authorId: typeof v.author_id === "string" ? v.author_id : null,
      authorName: str(one(v.author)?.full_name) || null,
      approvedByName: str(one(v.approver)?.full_name) || null,
      updatedAt: str(v.updated_at),
      publishedAt: typeof v.published_at === "string" ? v.published_at : null,
    }))
    .sort((a, b) => b.version - a.version);
  const ids = versions.map((v) => v.id);
  const [byLesson, byVersion] = await Promise.all([
    supabase.from("audit_log").select("action, details, created_at, actor:profiles(full_name)").eq("target_type", "lesson").eq("target_id", id).order("created_at", { ascending: false }).limit(50),
    ids.length ? supabase.from("audit_log").select("action, details, created_at, actor:profiles(full_name)").eq("target_type", "lesson_version").in("target_id", ids).order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: [] as Row[] }),
  ]);
  const history: AuditEntry[] = [...((byLesson.data ?? []) as Row[]), ...((byVersion.data ?? []) as Row[])]
    .map((a) => {
      const d = (a.details ?? {}) as Row;
      return { at: str(a.created_at), actorName: str(one(a.actor)?.full_name) || null, action: str(a.action), version: typeof d.version === "number" ? d.version : null, note: typeof d.note === "string" ? d.note : null };
    })
    .sort((a, b) => b.at.localeCompare(a.at));
  return { ok: true, data: { id: str(l.id), courseId: str(course?.id), courseTitle: str(course?.title), moduleTitle: str(mod?.title), versions, history } };
}

const SLUG = /^[a-z0-9-]{2,60}$/;

export async function saveCourse(input: { id?: string | null; slug: unknown; title: unknown; summary: unknown; competency: unknown; status: unknown }): Promise<ServiceResult<{ id: string }>> {
  if (!(await superAdmin())) return fail("unauthorized", "Only a super admin manages courses.");
  const slug = String(input.slug ?? "").trim().toLowerCase();
  const title = String(input.title ?? "").trim();
  if (!SLUG.test(slug)) return fail("validation_error", "Use lowercase letters, numbers and hyphens for the address (2–60).");
  if (title.length < 3 || title.length > 120) return fail("validation_error", "Give the course a title (3–120 characters).");
  if (!(String(input.competency) in COMPETENCIES)) return fail("validation_error", "Choose what the course builds.");
  if (!["draft", "published", "archived"].includes(String(input.status))) return fail("validation_error", "Choose a status.");
  if (input.id && !isUuid(input.id)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_course", { p_id: input.id ?? null, p_slug: slug, p_title: title, p_summary: String(input.summary ?? "").slice(0, 500), p_competency: input.competency, p_status: input.status });
  if (error?.code === "23505") return fail("validation_error", "Another course already uses that address.");
  const refused = explain<{ id: string }>(error, "We couldn't save the course. Please try again.");
  return refused ?? { ok: true, data: { id: String(data) } };
}

export async function addModule(courseId: string, title: unknown): Promise<ServiceResult<null>> {
  if (!(await superAdmin())) return fail("unauthorized", "Only a super admin manages courses.");
  const t = String(title ?? "").trim();
  if (!isUuid(courseId)) return fail("not_found", NOT_FOUND);
  if (t.length < 2 || t.length > 120) return fail("validation_error", "Give the module a title (2–120 characters).");
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_course_module", { p_course: courseId, p_title: t });
  return explain<null>(error, "We couldn't add the module. Please try again.") ?? { ok: true, data: null };
}

export async function addLesson(moduleId: string, title: unknown): Promise<ServiceResult<{ id: string }>> {
  if (!(await superAdmin())) return fail("unauthorized", "Only a super admin manages courses.");
  const t = String(title ?? "").trim();
  if (!isUuid(moduleId)) return fail("not_found", NOT_FOUND);
  if (t.length < 3 || t.length > 140) return fail("validation_error", "Give the lesson a title (3–140 characters).");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_lesson", { p_module: moduleId, p_title: t });
  return explain<{ id: string }>(error, "We couldn't add the lesson. Please try again.") ?? { ok: true, data: { id: String(data) } };
}

export async function saveDraft(versionId: string, raw: Parameters<typeof validateDraft>[0] & { aiDrafted?: unknown }): Promise<ServiceResult<null> & { fieldErrors?: DraftErrors }> {
  if (!(await superAdmin())) return fail("unauthorized", "Only a super admin manages courses.");
  if (!isUuid(versionId)) return fail("not_found", NOT_FOUND);
  const parsed = validateDraft(raw);
  if (!parsed.ok) return { ...fail<null>("validation_error", "Please fix the highlighted fields."), fieldErrors: parsed.errors };
  const v = parsed.value;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_lesson_draft", { p_version: versionId, p_title: v.title, p_format: v.format, p_body: v.body, p_video_url: v.videoUrl, p_duration: v.durationMinutes, p_ai_drafted: raw.aiDrafted === true });
  return explain<null>(error, "We couldn't save the draft. Your text is still here — please try again.") ?? { ok: true, data: null };
}

export async function newVersion(lessonId: string): Promise<ServiceResult<null>> {
  if (!(await superAdmin())) return fail("unauthorized", "Only a super admin manages courses.");
  if (!isUuid(lessonId)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { error } = await supabase.rpc("new_lesson_version", { p_lesson: lessonId });
  return explain<null>(error, "We couldn't start a new version. Please try again.") ?? { ok: true, data: null };
}

const MOVES: LessonState[] = ["review", "draft", "approved", "published", "archived"];

export async function transition(versionId: string, to: unknown, note: unknown): Promise<ServiceResult<null>> {
  if (!(await superAdmin())) return fail("unauthorized", "Only a super admin manages courses.");
  if (!isUuid(versionId)) return fail("not_found", NOT_FOUND);
  if (!MOVES.includes(to as LessonState)) return fail("validation_error", "That step isn't allowed.");
  const n = String(note ?? "").trim().slice(0, 500);
  const supabase = await createClient();
  const { error } = await supabase.rpc("transition_lesson_version", { p_version: versionId, p_to: to, p_note: n || null });
  return explain<null>(error, "We couldn't update the lesson. Please try again.") ?? { ok: true, data: null };
}
