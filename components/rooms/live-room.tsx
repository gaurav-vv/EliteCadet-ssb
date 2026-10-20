"use client";

import "@livekit/components-styles";
import { useState } from "react";
import { LiveKitRoom, VideoConference, useParticipants } from "@livekit/components-react";
import { MicOff, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { moderateAction } from "@/lib/actions/rooms";
import { safeAction } from "@/lib/utils/safe-action";

// The session's video room (T094): camera, microphone, screen share and chat
// from LiveKit's components. Students join with mic and camera off; the
// mentor (host) can mute or remove anyone.
export function LiveRoom({ sessionId, serverUrl, token, role, leaveHref }: { sessionId: string; serverUrl: string; token: string; role: "host" | "participant"; leaveHref: string }) {
  const [left, setLeft] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const host = role === "host";
  if (left) {
    return (
      <div role="status" className="glass-regular flex flex-col items-start gap-3 rounded-card p-6">
        <p className="text-sm text-ink">You left the room.</p>
        <div className="flex flex-wrap gap-3">
          <Button type="button" className="min-h-11" onClick={() => setLeft(false)}>
            Rejoin
          </Button>
          <a href={leaveHref} className="inline-flex min-h-11 items-center text-sm text-brand-accent hover:underline">
            Back to the session
          </a>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {problem && (
        <p role="alert" className="text-[13px] text-danger-text">
          {problem}
        </p>
      )}
      <LiveKitRoom
        serverUrl={serverUrl}
        token={token}
        connect
        audio={host}
        video={host}
        data-lk-theme="default"
        // LiveKit's stylesheet is unlayered CSS and overrides Tailwind height
        // utilities (AGENTS.md §7.12), so the size is set inline.
        style={{ height: "min(72vh, 760px)", position: "relative" }}
        className="overflow-hidden rounded-card"
        onDisconnected={() => setLeft(true)}
        onError={() => setProblem("We couldn't connect to the room. Check your connection, then rejoin.")}
        onMediaDeviceFailure={() => setProblem("Your camera or microphone isn't available. Check the browser's permission for this site.")}
      >
        <VideoConference />
        {host && <HostControls sessionId={sessionId} />}
      </LiveKitRoom>
      {!host && <p className="text-[12px] text-ink-secondary">You join with your microphone and camera off. Turn them on from the bar at the bottom when you&apos;re ready.</p>}
    </div>
  );
}

function HostControls({ sessionId }: { sessionId: string }) {
  const participants = useParticipants();
  const others = participants.filter((p) => !p.isLocal);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  async function act(identity: string, action: "mute" | "remove") {
    setPending(identity + action);
    const r = await safeAction(moderateAction(sessionId, identity, action));
    setPending(null);
    setMsg(r.ok ? null : (r.error?.message ?? "That didn't work."));
  }
  if (others.length === 0) return null;
  return (
    <section aria-label="Participants" className="absolute top-3 right-3 z-10 flex max-h-[50%] w-64 flex-col gap-1 overflow-y-auto rounded-card bg-white/95 p-3 text-ink shadow-md">
      <h2 className="text-[11px] font-semibold tracking-[0.04em] text-ink-secondary uppercase">In the room ({others.length})</h2>
      {msg && (
        <p role="alert" className="text-[12px] text-danger-text">
          {msg}
        </p>
      )}
      <ul className="flex flex-col">
        {others.map((p) => (
          <li key={p.identity} className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-[13px]">{p.name || "Student"}</span>
            <span className="flex shrink-0">
              <Button type="button" variant="ghost" size="icon" aria-label={`Mute ${p.name || "this student"}`} disabled={pending !== null || !p.isMicrophoneEnabled} onClick={() => void act(p.identity, "mute")}>
                <MicOff aria-hidden="true" size={16} />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${p.name || "this student"} from the room`} disabled={pending !== null} onClick={() => void act(p.identity, "remove")}>
                <UserMinus aria-hidden="true" size={16} />
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
