// Courses and versioned lessons (T106, PRD §14, FR-CONT-01).

export type LessonState = "draft" | "review" | "approved" | "published" | "deprecated" | "archived";
export type LessonFormat = "text" | "video";
export type CourseStatus = "draft" | "published" | "archived";
export type Competency = "communication" | "self_awareness" | "interview" | "psychology" | "gto" | "revision" | "consistency" | "general";

export const COMPETENCIES: Record<Competency, string> = {
  general: "General",
  communication: "Communication",
  self_awareness: "Self-awareness",
  interview: "Interview",
  psychology: "Psychology",
  gto: "GTO",
  revision: "Revision",
  consistency: "Consistency",
};

export const LESSON_STATES: Record<LessonState, string> = {
  draft: "Draft",
  review: "In review",
  approved: "Approved",
  published: "Published",
  deprecated: "Replaced",
  archived: "Archived",
};

// ---- Authoring (super admin) ----

export interface AdminCourseSummary {
  id: string;
  slug: string;
  title: string;
  competency: Competency;
  status: CourseStatus;
  modules: number;
  lessons: number;
  publishedLessons: number;
  inReview: number;
}

export interface AdminLessonRow {
  id: string;
  position: number;
  title: string;
  latestVersion: number;
  latestState: LessonState;
  hasPublished: boolean;
}

export interface AdminCourse {
  id: string;
  slug: string;
  title: string;
  summary: string;
  competency: Competency;
  status: CourseStatus;
  modules: { id: string; title: string; position: number; lessons: AdminLessonRow[] }[];
}

export interface LessonVersion {
  id: string;
  version: number;
  state: LessonState;
  title: string;
  format: LessonFormat;
  body: string;
  videoUrl: string | null;
  durationMinutes: number | null;
  aiDrafted: boolean;
  authorId: string | null;
  authorName: string | null;
  approvedByName: string | null;
  updatedAt: string;
  publishedAt: string | null;
}

export interface AuditEntry {
  at: string;
  actorName: string | null;
  action: string;
  version: number | null;
  note: string | null;
}

export interface AdminLesson {
  id: string;
  courseId: string;
  courseTitle: string;
  moduleTitle: string;
  versions: LessonVersion[];
  history: AuditEntry[];
}

export interface LessonDraftInput {
  title: string;
  format: string;
  body: string;
  videoUrl: string;
  durationMinutes: string;
  aiDrafted: boolean;
}

// ---- Learning ----

export interface LearnCourseSummary {
  slug: string;
  title: string;
  summary: string;
  competency: Competency;
  lessons: number;
  completed: number;
  /** Minutes of the lessons not yet done, from their stated lengths; null when none state one. */
  minutesLeft: number | null;
  /** The first lesson not yet done, in course order; null when every lesson is done. */
  next: { id: string; title: string; number: number } | null;
}

export interface LearnLessonRow {
  id: string;
  title: string;
  durationMinutes: number | null;
  format: LessonFormat;
  /** "done" = completed this version; "updated" = completed an earlier version. */
  progress: "not_started" | "done" | "updated";
}

export interface LearnCourse {
  slug: string;
  title: string;
  summary: string;
  competency: Competency;
  modules: { title: string; lessons: LearnLessonRow[] }[];
}

export interface LearnLesson {
  id: string;
  courseSlug: string;
  courseTitle: string;
  title: string;
  format: LessonFormat;
  body: string;
  videoUrl: string | null;
  durationMinutes: number | null;
  version: number;
  progress: LearnLessonRow["progress"];
  nextLessonId: string | null;
}
