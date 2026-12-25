"use server";

import { revalidatePath } from "next/cache";
import { changeAcademyDocumentStatus, createAcademyDocument, updateAcademyDocument, type AcademyDocumentInput } from "@/lib/server/content/academy-service";

export async function createAcademyDocumentAction(input: AcademyDocumentInput) {
  const r = await createAcademyDocument(input);
  if (r.ok) revalidatePath("/academy/documents");
  return r;
}

export async function updateAcademyDocumentAction(id: string, input: AcademyDocumentInput) {
  const r = await updateAcademyDocument(id, input);
  if (r.ok) revalidatePath("/academy/documents", "layout");
  return r;
}

export async function changeAcademyDocumentStatusAction(id: string, status: string) {
  const r = await changeAcademyDocumentStatus(id, status);
  if (r.ok) revalidatePath("/academy/documents", "layout");
  return r;
}
