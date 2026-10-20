// Local demo only (never production): creates the four "Preview as <role>"
// accounts in a LOCAL Supabase, linked into one academy, so every role has
// something real to show. Passwords come from DEV_PREVIEW_PASSWORD in
// .env.local; nothing secret is written to the repository.
//
//   node --env-file=.env.local scripts/local-demo/create-accounts.mjs
//   then: psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -f scripts/local-demo/seed.sql

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const password = process.env.DEV_PREVIEW_PASSWORD ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error("Refusing to run: NEXT_PUBLIC_SUPABASE_URL is not a local Supabase.");
if (!key || password.length < 16) throw new Error("Set SUPABASE_SERVICE_ROLE_KEY and DEV_PREVIEW_PASSWORD (16+ characters) in .env.local.");

const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

async function ensure(email, fullName, appMeta, userMeta = {}) {
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName, ...userMeta }, app_metadata: appMeta });
  if (error && !/already/i.test(error.message)) throw error;
  if (data?.user) return data.user.id;
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 200 });
  return list.users.find((u) => u.email === email)?.id;
}

await ensure("preview.superadmin@ssbacademy.dev", "Preview Super Admin", { role: "super_admin" });
await ensure("preview.reviewer@ssbacademy.dev", "Preview Reviewer", { role: "super_admin" });
const adminId = await ensure("preview.academy@ssbacademy.dev", "Preview Admin", { role: "academy_admin" }, { academy_name: "Preview Academy" });
const { data: profile } = await admin.from("profiles").select("academy_id").eq("id", adminId).single();
const academyId = profile.academy_id;
await ensure("preview.mentor@ssbacademy.dev", "Preview Mentor", { role: "mentor", academy_id: academyId });
await ensure("preview.student@ssbacademy.dev", "Preview Student", { role: "student", academy_id: academyId });
await ensure("preview.student2@ssbacademy.dev", "Aarav Sharma", { role: "student", academy_id: academyId });
console.log("Local demo accounts ready in Preview Academy.");
