import type { AiFeedbackState } from "@/types/ai";

// GTO Group Discussion with simulated participants (FR-GTO-03, 0033).

export type GdSpeaker = "moderator" | "student" | "arjun" | "meera" | "kabir";

export interface GdTopic {
  key: string;
  topic: string;
}

export interface GdMessage {
  id: string;
  seq: number;
  speaker: GdSpeaker;
  body: string;
  createdAt: string;
}

export interface GdView {
  id: string;
  topic: string;
  maxTurns: number;
  status: "active" | "completed";
  createdAt: string;
  messages: GdMessage[];
  /** How many times the student has spoken. */
  studentTurns: number;
  /** Active and the student spoke last: the others are replying, since this time. */
  waitingSince: string | null;
  feedback: AiFeedbackState;
}

export interface GdSummary {
  id: string;
  topic: string;
  status: "active" | "completed";
  studentTurns: number;
  maxTurns: number;
  createdAt: string;
  feedback: AiFeedbackState["status"];
}
