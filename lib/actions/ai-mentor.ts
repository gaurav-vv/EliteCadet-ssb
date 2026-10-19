"use server";

import { revalidatePath } from "next/cache";
import { answerEscalation, ask, deleteConversation, escalateReply, rateReply, retryReply } from "@/lib/server/ai-mentor/service";

const refresh = () => revalidatePath("/student/mentor");

export async function askAction(conversationId: string | null, text: string) {
  const r = await ask(conversationId, text, new Date().toISOString());
  if (r.ok) refresh();
  return r;
}

export async function retryAction(messageId: string) {
  const r = await retryReply(messageId, new Date().toISOString());
  if (r.ok) refresh();
  return r;
}

export async function rateAction(messageId: string, helpful: boolean) {
  const r = await rateReply(messageId, helpful);
  if (r.ok) refresh();
  return r;
}

export async function escalateAction(messageId: string) {
  const r = await escalateReply(messageId);
  if (r.ok) refresh();
  return r;
}

export async function deleteConversationAction(id: string) {
  const r = await deleteConversation(id);
  if (r.ok) refresh();
  return r;
}

export async function answerEscalationAction(id: string, answer: string) {
  const r = await answerEscalation(id, answer);
  if (r.ok) revalidatePath("/mentor/questions");
  return r;
}
