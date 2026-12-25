// Academy documents (T093): content an Academy Admin publishes to their own
// academy's students and mentors, usually as a file. RLS (0028) scopes every
// read and write to the admin's academy; the item is assigned to the whole
// academy automatically.

import { getActor } from "@/lib/server/auth/guard";
import { toContent } from "@/lib/server/content/repository";
import { EMPTY_PUBLISH } from "@/lib/server/content/service";
import { canTransition, isAudience, isCategory, isContentStatus } from "@/lib/server/content/validation";
import { createClient } from "@/lib/supabase/server";
import { mapDbError, type ServiceResult } from "@/lib/server/users/service";
import { isUuid } from "@/lib/server/users/validation";
import { CONTENT_STATUSES, type ContentRecord } from "@/types/content";

const COLUMNS = "id, title, description, category, type, difficulty, target_role, visibility, status, body, external_url, owner_type, is_template, template_source_id, created_at, updated_at, published_at, file_name, file_type, file_size";
const NOT_FOUND = "That document isn't available.";
const fail = <T>(code: "unauthorized" | "not_found" | "validation_error", message: string): ServiceResult<T> => ({ ok: false, error: { code, message } });

export interface AcademyDocumentInput {
  title: unknown;
  description: unknown;
  category: unknown;
  targetRole: unknown;
}

async function admin() {
  const a = await getActor();
  return a && a.profile.role === "academy_admin" && a.profile.academyId ? { id: a.id, academyId: a.profile.academyId } : null;
}

export function validateDocument(input: AcademyDocumentInput): { ok: true; value: { title: string; description: string | null; category: string; target_role: string } } | { ok: false; error: string } {
  const title = String(input.title ?? "").trim().replace(/\s+/g, " ");
  const description = String(input.description ?? "").trim();
  if (title.length < 3 || title.length > 140) return { ok: false, error: "Give the document a title (3–140 characters)." };
  if (description.length > 500) return { ok: false, error: "Keep the description under 500 characters." };
  if (!isCategory(input.category)) return { ok: false, error: "Choose a category." };
  if (!isAudience(input.targetRole)) return { ok: false, error: "Choose who it's for." };
  return { ok: true, value: { title, description: description || null, category: String(input.category), target_role: String(input.targetRole) } };
}

export async function listAcademyDocuments(): Promise<ServiceResult<ContentRecord[]>> {
  const me = await admin();
  if (!me) return fail("unauthorized", "Only an academy admin manages academy documents.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("contents").select(COLUMNS).eq("owner_type", "academy").eq("owner_academy_id", me.academyId).order("updated_at", { ascending: false }).limit(200);
  if (error) return mapDbError(error, "We couldn't load your documents. Please try again.");
  return { ok: true, data: (data ?? []).map(toContent).filter((c): c is ContentRecord => c !== null) };
}

export async function getAcademyDocument(id: string): Promise<ServiceResult<ContentRecord>> {
  const me = await admin();
  if (!me) return fail("unauthorized", "Only an academy admin manages academy documents.");
  if (!isUuid(id)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { data, error } = await supabase.from("contents").select(COLUMNS).eq("id", id).eq("owner_type", "academy").eq("owner_academy_id", me.academyId).maybeSingle();
  if (error) return mapDbError(error, "We couldn't load this document. Please try again.");
  const c = data ? toContent(data) : null;
  return c ? { ok: true, data: c } : fail("not_found", NOT_FOUND);
}

export async function createAcademyDocument(input: AcademyDocumentInput): Promise<ServiceResult<{ id: string }>> {
  const me = await admin();
  if (!me) return fail("unauthorized", "Only an academy admin manages academy documents.");
  const v = validateDocument(input);
  if (!v.ok) return fail("validation_error", v.error);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contents")
    .insert({ ...v.value, type: "document", difficulty: "medium", status: "draft", owner_type: "academy", owner_id: me.id, owner_academy_id: me.academyId, created_by: me.id, updated_by: me.id })
    .select("id")
    .single();
  if (error) return mapDbError(error, "We couldn't create the document. Please try again.");
  return { ok: true, data: { id: String(data.id) } };
}

export async function updateAcademyDocument(id: string, input: AcademyDocumentInput): Promise<ServiceResult<null>> {
  const me = await admin();
  if (!me) return fail("unauthorized", "Only an academy admin manages academy documents.");
  if (!isUuid(id)) return fail("not_found", NOT_FOUND);
  const v = validateDocument(input);
  if (!v.ok) return fail("validation_error", v.error);
  const supabase = await createClient();
  const { data, error } = await supabase.from("contents").update({ ...v.value, updated_by: me.id }).eq("id", id).eq("owner_type", "academy").select("id");
  if (error) return mapDbError(error, "We couldn't save the document. Please try again.");
  return (data ?? []).length ? { ok: true, data: null } : fail("not_found", NOT_FOUND);
}

export async function changeAcademyDocumentStatus(id: string, status: unknown): Promise<ServiceResult<null>> {
  const found = await getAcademyDocument(id);
  if (!found.ok || !found.data) return found as ServiceResult<never>;
  if (!isContentStatus(status)) return fail("validation_error", "Choose a valid status.");
  if (!canTransition(found.data.status, status)) return fail("validation_error", `A ${CONTENT_STATUSES[found.data.status].toLowerCase()} document can't move to ${CONTENT_STATUSES[status].toLowerCase()}.`);
  const supabase = await createClient();
  const { error } = await supabase.from("contents").update({ status }).eq("id", id).eq("owner_type", "academy");
  if (error?.code === "23514") return fail("validation_error", EMPTY_PUBLISH);
  if (error) return mapDbError(error, "We couldn't change the status. Please try again.");
  return { ok: true, data: null };
}
