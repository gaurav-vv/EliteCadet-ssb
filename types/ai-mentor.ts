import { en } from "@/lib/i18n/messages";

// AI Mentor (T108, FR-AI-01/02): grounded chat for students, with the
// evidence behind every reply and a path to a human mentor.

export type MentorRole = "student" | "assistant" | "mentor";
export type MentorMessageStatus = "done" | "pending" | "failed";

export interface MentorSourceRef {
  id: string;
  lessonId: string;
  courseSlug: string;
  title: string;
  version: number;
}

export interface MentorEvidence {
  statement: string;
  from: "lesson" | "your_progress" | "your_plan";
  ref: string;
}

export interface MentorMessage {
  id: string;
  seq: number;
  role: MentorRole;
  body: string;
  status: MentorMessageStatus;
  sources: MentorSourceRef[];
  evidence: MentorEvidence[];
  escalateSuggested: boolean;
  escalateReason: string | null;
  escalated: boolean;
  helpful: boolean | null;
  createdAt: string;
}

export interface MentorConversationSummary {
  id: string;
  title: string;
  lastMessageAt: string;
}

export interface MentorConversation extends MentorConversationSummary {
  messages: MentorMessage[];
}

export interface MentorEscalation {
  id: string;
  studentId: string;
  studentName: string;
  question: string;
  aiReply: string;
  status: "open" | "answered";
  createdAt: string;
  answeredAt: string | null;
}

/** Shown wherever the AI Mentor speaks (specs.md §0.1). The text lives in lib/i18n/messages.ts. */
export const AI_MENTOR_LABEL = en["aiMentor.label"];
export const AI_MENTOR_RETENTION = en["aiMentor.retention"];
export const AI_MENTOR_DAILY_LIMIT = 30;
