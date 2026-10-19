// Live rooms (T094, specs.md §8a.4h). Who may join is decided by the database
// (room_access, 0029); only then does the server sign a short-lived LiveKit
// token for that one room. The mentor is the host (room admin); students can
// speak and share once in, but join muted (the client starts them muted).

import { AccessToken, RoomServiceClient } from "livekit-server-sdk";
import { getActor } from "@/lib/server/auth/guard";
import { roomConfig, type RoomConfig } from "@/lib/server/rooms/config";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/server/users/validation";
import type { ServiceResult } from "@/lib/server/users/service";

export type RoomRefusal = "not_allowed" | "no_room" | "cancelled" | "not_open_yet" | "closed" | "not_configured" | "unavailable";

export interface RoomJoin {
  serverUrl: string;
  token: string;
  role: "host" | "participant";
  room: string;
  title: string;
  identity: string;
  closesAt: string;
}

export interface RoomAccess {
  room: string;
  role: "host" | "participant";
  identity: string;
  name: string;
  title: string;
  opens_at: string;
  closes_at: string;
}

export interface RoomRefused {
  ok: false;
  reason: RoomRefusal;
  error: { code: "not_found" | "validation_error"; message: string };
}

const REFUSALS: RoomRefusal[] = ["not_allowed", "no_room", "cancelled", "not_open_yet", "closed"];
const refuse = (reason: RoomRefusal): RoomRefused => ({ ok: false, reason, error: { code: reason === "not_allowed" ? "not_found" : "validation_error", message: reason } });

async function access(sessionId: string): Promise<{ ok: true; data: RoomAccess } | RoomRefused> {
  const actor = await getActor();
  if (!actor) return refuse("not_allowed");
  if (!isUuid(sessionId)) return refuse("not_allowed");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("room_access", { p_session: sessionId });
  if (error) {
    const reason = REFUSALS.find((r) => r === error.message) ?? (error.code === "42501" ? "not_allowed" : "unavailable");
    return refuse(reason);
  }
  return { ok: true, data: data as RoomAccess };
}

/** A join token, valid for 10 minutes to connect, for this person in this session's room. */
export async function signToken(cfg: RoomConfig, a: RoomAccess): Promise<string> {
  const at = new AccessToken(cfg.apiKey, cfg.apiSecret, { identity: a.identity, name: a.name, ttl: "10m", metadata: JSON.stringify({ role: a.role }) });
  at.addGrant({ roomJoin: true, room: a.room, canPublish: true, canSubscribe: true, canPublishData: true, roomAdmin: a.role === "host" });
  return at.toJwt();
}

export async function getRoomJoin(sessionId: string): Promise<{ ok: true; data: RoomJoin } | RoomRefused> {
  const a = await access(sessionId);
  if (!a.ok) return a;
  const cfg = roomConfig();
  if (!cfg) return refuse("not_configured");
  const token = await signToken(cfg, a.data);
  return { ok: true, data: { serverUrl: cfg.url, token, role: a.data.role, room: a.data.room, title: a.data.title, identity: a.data.identity, closesAt: a.data.closes_at } };
}

/** Host only: mute someone's microphone, or remove them from the room. */
export async function moderate(sessionId: string, identity: string, action: "mute" | "remove"): Promise<ServiceResult<null>> {
  const a = await access(sessionId);
  if (!a.ok) return { ok: false, error: { code: "not_found", message: "That room isn't available." } };
  if (a.data.role !== "host") return { ok: false, error: { code: "unauthorized", message: "Only the mentor can do that." } };
  if (!isUuid(identity) || identity === a.data.identity) return { ok: false, error: { code: "validation_error", message: "Choose a participant." } };
  const cfg = roomConfig();
  if (!cfg) return { ok: false, error: { code: "validation_error", message: "Video rooms aren't set up yet." } };
  const client = new RoomServiceClient(cfg.httpUrl, cfg.apiKey, cfg.apiSecret);
  try {
    if (action === "remove") {
      await client.removeParticipant(a.data.room, identity);
    } else {
      const p = await client.getParticipant(a.data.room, identity);
      // TrackType.AUDIO = 0 in LiveKit's protocol.
      await Promise.all((p.tracks ?? []).filter((t) => Number(t.type) === 0 && !t.muted).map((t) => client.mutePublishedTrack(a.data.room, identity, t.sid, true)));
    }
    return { ok: true, data: null };
  } catch {
    return { ok: false, error: { code: "validation_error", message: "That didn't work. They may have already left." } };
  }
}
