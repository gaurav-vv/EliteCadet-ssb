"use server";

import { moderate } from "@/lib/server/rooms/service";

export async function moderateAction(sessionId: string, identity: string, action: "mute" | "remove") {
  return moderate(sessionId, identity, action === "remove" ? "remove" : "mute");
}
