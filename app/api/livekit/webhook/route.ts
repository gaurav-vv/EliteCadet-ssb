import { NextResponse, type NextRequest } from "next/server";
import { WebhookReceiver } from "livekit-server-sdk";
import { roomConfig } from "@/lib/server/rooms/config";
import { createAdminClient } from "@/lib/supabase/admin";

// LiveKit → app: who joined or left a room (T094). The signature is checked
// with the API secret before anything is recorded; the database then counts
// only students on that session (record_room_presence, 0029).
export async function POST(request: NextRequest) {
  const cfg = roomConfig();
  if (!cfg) return new NextResponse("not configured", { status: 503 });
  const body = await request.text();
  let event;
  try {
    event = await new WebhookReceiver(cfg.apiKey, cfg.apiSecret).receive(body, request.headers.get("authorization") ?? undefined);
  } catch {
    return new NextResponse("invalid signature", { status: 401 });
  }
  const kind = event.event === "participant_joined" ? "joined" : event.event === "participant_left" ? "left" : null;
  const room = event.room?.name;
  const identity = event.participant?.identity;
  if (kind && room && identity && /^[0-9a-f-]{36}$/.test(identity)) {
    try {
      const { error } = await createAdminClient().rpc("record_room_presence", { p_room: room, p_user: identity, p_event: kind });
      if (error) console.error("[livekit] presence not recorded", { code: error.code });
    } catch {
      console.error("[livekit] admin client unavailable");
    }
  }
  return NextResponse.json({ ok: true });
}
