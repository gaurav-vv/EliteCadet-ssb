// @vitest-environment node
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccessToken } from "livekit-server-sdk";

const sb = vi.hoisted(() => ({ rpc: vi.fn(), adminRpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: sb.rpc }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc: sb.adminRpc }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));

import { getActor } from "@/lib/server/auth/guard";
import { roomConfig } from "@/lib/server/rooms/config";
import { getRoomJoin, moderate } from "@/lib/server/rooms/service";
import { POST as webhook } from "@/app/api/livekit/webhook/route";

const S = "11111111-1111-4111-8111-111111111111";
const ME = "22222222-2222-4222-8222-222222222222";
const ENV = { LIVEKIT_URL: "wss://example.livekit.cloud", LIVEKIT_API_KEY: "APItestkey", LIVEKIT_API_SECRET: "a-test-secret-that-is-long-enough-1234567890" };
const access = (role: "host" | "participant") => ({ room: `session-${S}`, role, identity: ME, name: "Asha", title: "GD practice", opens_at: "x", closes_at: "2026-10-19T12:00:00Z" });
const claims = (jwt: string) => JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());

beforeEach(() => {
  Object.assign(process.env, ENV);
  vi.mocked(getActor).mockReset().mockResolvedValue({ id: ME, email: null, profile: { id: ME, role: "student", fullName: "Asha", academyId: "a", status: "active" } } as never);
  sb.rpc.mockReset();
  sb.adminRpc.mockReset().mockResolvedValue({ data: null, error: null });
});

describe("room join", () => {
  it("signs a short-lived token for this one room only, after the database allows it", async () => {
    sb.rpc.mockResolvedValue({ data: access("participant"), error: null });
    const r = await getRoomJoin(S);
    expect(sb.rpc).toHaveBeenCalledWith("room_access", { p_session: S });
    expect(r.ok && r.data.serverUrl).toBe(ENV.LIVEKIT_URL);
    const c = claims(r.ok ? r.data.token : "");
    expect(c.sub).toBe(ME);
    expect(c.video).toMatchObject({ roomJoin: true, room: `session-${S}`, canPublish: true });
    expect(c.video.roomAdmin).toBeFalsy();
    expect(c.exp - c.nbf).toBeLessThanOrEqual(600);
  });

  it("makes only the mentor the room's host", async () => {
    sb.rpc.mockResolvedValue({ data: access("host"), error: null });
    const r = await getRoomJoin(S);
    expect(claims(r.ok ? r.data.token : "").video.roomAdmin).toBe(true);
  });

  it.each([
    ["not_allowed", "42501"],
    ["cancelled", "23514"],
    ["not_open_yet", "23514"],
    ["closed", "23514"],
  ])("signs nothing when the database says %s", async (reason, code) => {
    sb.rpc.mockResolvedValue({ data: null, error: { message: reason, code } });
    const r = await getRoomJoin(S);
    expect(r).toMatchObject({ ok: false, reason });
  });

  it("says rooms aren't set up when LiveKit isn't configured, and never leaks the secret", async () => {
    delete process.env.LIVEKIT_API_SECRET;
    sb.rpc.mockResolvedValue({ data: access("participant"), error: null });
    expect(await getRoomJoin(S)).toMatchObject({ ok: false, reason: "not_configured" });
    expect(roomConfig({ LIVEKIT_URL: "https://not-websocket", LIVEKIT_API_KEY: "k", LIVEKIT_API_SECRET: "s" } as never)).toBeNull();
  });

  it("only the host can mute or remove", async () => {
    sb.rpc.mockResolvedValue({ data: access("participant"), error: null });
    expect((await moderate(S, "33333333-3333-4333-8333-333333333333", "remove")).error?.code).toBe("unauthorized");
    sb.rpc.mockResolvedValue({ data: access("host"), error: null });
    expect((await moderate(S, ME, "remove")).error?.code).toBe("validation_error"); // not yourself
  });
});

describe("LiveKit webhook", () => {
  async function signed(body: string, secret = ENV.LIVEKIT_API_SECRET) {
    const at = new AccessToken(ENV.LIVEKIT_API_KEY, secret);
    at.sha256 = createHash("sha256").update(body).digest("base64");
    return at.toJwt();
  }
  const event = (kind: string, identity = ME) => JSON.stringify({ event: kind, room: { name: `session-${S}` }, participant: { identity }, id: "EV_1", createdAt: "1" });
  const post = (body: string, auth?: string) => webhook(new Request("http://x/api/livekit/webhook", { method: "POST", body, headers: auth ? { authorization: auth } : {} }) as never);

  it("records a signed join for the database to count", async () => {
    const body = event("participant_joined");
    const res = await post(body, await signed(body));
    expect(res.status).toBe(200);
    expect(sb.adminRpc).toHaveBeenCalledWith("record_room_presence", { p_room: `session-${S}`, p_user: ME, p_event: "joined" });
  });

  it("refuses unsigned or forged events", async () => {
    const body = event("participant_joined");
    expect((await post(body)).status).toBe(401);
    expect((await post(body, await signed(body, "another-secret-that-is-long-enough-0987654321"))).status).toBe(401);
    expect((await post(event("participant_joined", "33333333-3333-4333-8333-333333333333"), await signed(body))).status).toBe(401); // body changed after signing
    expect(sb.adminRpc).not.toHaveBeenCalled();
  });

  it("ignores events that aren't joins or leaves", async () => {
    const body = event("room_started");
    expect((await post(body, await signed(body))).status).toBe(200);
    expect(sb.adminRpc).not.toHaveBeenCalled();
  });
});
