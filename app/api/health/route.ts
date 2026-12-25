// Health check for uptime monitors (T125). Public, no data, no secrets: says the web app is up and
// whether the Supabase auth service answers. Never cached.

import { NextResponse } from "next/server";
import { checkAuthHealth } from "@/lib/api/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await checkAuthHealth();
  const healthy = auth !== "unreachable";
  return NextResponse.json({ status: healthy ? "ok" : "degraded", app: "ok", auth }, { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
