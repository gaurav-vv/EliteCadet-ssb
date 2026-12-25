// File materials (T093, specs.md §8a.4h). Every step runs as the signed-in
// user (anon key + RLS), so Storage's own rules (0028) apply on top of these
// checks; the service role is never used.
//
// Upload = prepare (server: may this person manage the item? which path?) →
// the browser uploads to that one-time signed URL → finish (server: read the
// first bytes back, check the real type and size, attach). See 0028.

import { getActor } from "@/lib/server/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { mapDbError, type ServiceResult } from "@/lib/server/users/service";
import { isUuid } from "@/lib/server/users/validation";
import { FILE_KINDS, MAX_FILE_BYTES, SIGNED_URL_SECONDS, buildObjectPath, checkUploadRequest, cleanFileName, kindFromName, objectPathPattern, sniffKind } from "@/lib/server/content/files";

const BUCKET = "materials";
const NOT_FOUND = "That item isn't available.";
const fail = <T>(code: "unauthorized" | "not_found" | "validation_error", message: string): ServiceResult<T> => ({ ok: false, error: { code, message } });

async function canManage(contentId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("can_manage_content", { p_content: contentId });
  return data === true;
}

export async function prepareUpload(contentId: string, name: unknown, size: unknown): Promise<ServiceResult<{ path: string; token: string }>> {
  const actor = await getActor();
  if (!actor || actor.profile.role === "student") return fail("unauthorized", "Only staff upload files.");
  if (!isUuid(contentId)) return fail("not_found", NOT_FOUND);
  const check = checkUploadRequest(String(name ?? ""), Number(size));
  if (!check.ok) return fail("validation_error", check.error);
  if (!(await canManage(contentId))) return fail("not_found", NOT_FOUND);
  const path = buildObjectPath(contentId, check.kind);
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return fail("validation_error", "We couldn't start the upload. Please try again.");
  return { ok: true, data: { path, token: data.token } };
}

/** The first bytes of an uploaded object, read through a one-minute signed link. */
async function readHead(path: string): Promise<Uint8Array | null> {
  const supabase = await createClient();
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60);
  if (!data?.signedUrl) return null;
  try {
    const res = await fetch(data.signedUrl, { headers: { Range: "bytes=0-4095" }, cache: "no-store" });
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer()).slice(0, 4096);
  } catch {
    return null;
  }
}

export async function finishUpload(contentId: string, path: unknown, name: unknown): Promise<ServiceResult<{ name: string; size: number }>> {
  const actor = await getActor();
  if (!actor || actor.profile.role === "student") return fail("unauthorized", "Only staff upload files.");
  if (!isUuid(contentId)) return fail("not_found", NOT_FOUND);
  const p = String(path ?? "");
  if (!objectPathPattern(contentId).test(p)) return fail("validation_error", "That upload doesn't belong to this item.");
  if (!(await canManage(contentId))) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const discard = async (message: string) => {
    await supabase.storage.from(BUCKET).remove([p]);
    return fail<{ name: string; size: number }>("validation_error", message);
  };

  const info = await supabase.storage.from(BUCKET).info(p);
  const size = Number(info.data?.size ?? 0);
  if (info.error || !size) return fail("validation_error", "The upload didn't finish. Please try again.");
  if (size > MAX_FILE_BYTES) return discard("Files can be up to 50 MB.");

  const head = await readHead(p);
  if (!head) return fail("validation_error", "We couldn't check the file. Please try again.");
  const real = sniffKind(head);
  const claimed = kindFromName(p);
  if (!real || real !== claimed) return discard("That file isn't what its name says. Upload a real PDF, Word, PowerPoint, Excel, PNG, JPG, MP3 or MP4 file.");

  const displayName = cleanFileName(String(name ?? ""));
  const nameWithExt = kindFromName(displayName) === real ? displayName : `${displayName}.${real}`;
  const { data: previous, error } = await supabase.rpc("attach_content_file", { p_content: contentId, p_path: p, p_name: nameWithExt, p_type: FILE_KINDS[real].mime, p_size: size });
  if (error?.code === "42501") return fail("not_found", NOT_FOUND);
  if (error) return mapDbError(error, "We couldn't attach the file. Please try again.");
  // The replaced file is no longer readable by anyone; remove it.
  if (typeof previous === "string" && previous && previous !== p) await supabase.storage.from(BUCKET).remove([previous]);
  return { ok: true, data: { name: nameWithExt, size } };
}

/** A short-lived link to an item's current file, for someone who may read it. */
export async function getFileLink(contentId: string): Promise<ServiceResult<{ url: string }>> {
  const actor = await getActor();
  if (!actor) return fail("unauthorized", "Please sign in again.");
  if (!isUuid(contentId)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  // RLS: only content this person may read (or manage) comes back.
  const { data, error } = await supabase.from("contents").select("file_path").eq("id", contentId).maybeSingle();
  if (error) return mapDbError(error, "We couldn't open the file. Please try again.");
  const path = typeof data?.file_path === "string" ? data.file_path : null;
  if (!path) return fail("not_found", NOT_FOUND);
  const signed = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (signed.error || !signed.data) return fail("not_found", NOT_FOUND);
  return { ok: true, data: { url: signed.data.signedUrl } };
}

export async function removeFile(contentId: string): Promise<ServiceResult<null>> {
  const actor = await getActor();
  if (!actor || actor.profile.role !== "super_admin") return fail("unauthorized", "Only a super admin deletes files.");
  if (!isUuid(contentId)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("remove_content_file", { p_content: contentId });
  if (error?.code === "23514") return fail("validation_error", "This item has no file.");
  if (error) return mapDbError(error, "We couldn't delete the file. Please try again.");
  if (typeof data === "string") await supabase.storage.from(BUCKET).remove([data]);
  return { ok: true, data: null };
}
