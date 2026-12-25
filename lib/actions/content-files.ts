"use server";

import { revalidatePath } from "next/cache";
import { finishUpload, prepareUpload, removeFile } from "@/lib/server/content/file-service";

export async function prepareUploadAction(contentId: string, name: string, size: number) {
  return prepareUpload(contentId, name, size);
}

export async function finishUploadAction(contentId: string, path: string, name: string) {
  const r = await finishUpload(contentId, path, name);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

export async function removeFileAction(contentId: string) {
  const r = await removeFile(contentId);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}
