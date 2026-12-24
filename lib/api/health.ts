// Reachability check for the Supabase auth service, used by /api/health (T125). Reads no user data.

export type AuthHealth = "ok" | "unreachable" | "not_configured";

const TIMEOUT_MS = 4000;

export async function checkAuthHealth(env: { url?: string; anonKey?: string } = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY }): Promise<AuthHealth> {
  if (!env.url) return "not_configured";
  try {
    const res = await fetch(`${env.url.replace(/\/$/, "")}/auth/v1/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { apikey: env.anonKey ?? "" },
    });
    return res.ok ? "ok" : "unreachable";
  } catch {
    return "unreachable";
  }
}
