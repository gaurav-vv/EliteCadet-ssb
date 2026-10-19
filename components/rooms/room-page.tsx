import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Video } from "lucide-react";
import { LiveRoom } from "@/components/rooms/live-room";
import { EmptyState } from "@/components/ui/empty-state";
import { getRoomJoin, type RoomRefusal } from "@/lib/server/rooms/service";

const MESSAGES: Record<Exclude<RoomRefusal, "not_allowed">, { title: string; description: string }> = {
  not_open_yet: { title: "The room isn't open yet", description: "It opens 15 minutes before the session starts. Come back then." },
  closed: { title: "This room has closed", description: "Rooms close 30 minutes after the session ends." },
  cancelled: { title: "This session was cancelled", description: "There's no room for a cancelled session." },
  no_room: { title: "This session doesn't use a video room", description: "Use the meeting link or location on the session instead." },
  not_configured: { title: "Video rooms aren't set up yet", description: "Ask the platform team to connect LiveKit. Use another meeting link for now." },
  unavailable: { title: "We couldn't open the room", description: "Please try again in a moment." },
};

// The room page for both roles (T094). Who may join is decided server-side
// by the database; anyone else gets "not found".
export async function RoomPage({ sessionId, backHref }: { sessionId: string; backHref: string }) {
  const join = await getRoomJoin(sessionId);
  if (!join.ok && join.reason === "not_allowed") notFound();
  return (
    <div className="flex flex-col gap-4 pb-10">
      <Link href={backHref} className="inline-flex w-fit items-center gap-1 text-[13px] text-ink-secondary no-underline hover:text-ink">
        <ChevronLeft aria-hidden="true" size={16} />
        Sessions
      </Link>
      {join.ok ? (
        <>
          <h1 className="text-[22px] font-bold text-ink">{join.data.title}</h1>
          <LiveRoom sessionId={sessionId} serverUrl={join.data.serverUrl} token={join.data.token} role={join.data.role} leaveHref={backHref} />
        </>
      ) : (
        <div className="glass-regular rounded-card">
          <EmptyState icon={<Video aria-hidden="true" size={22} />} title={MESSAGES[join.reason as Exclude<RoomRefusal, "not_allowed">].title} description={MESSAGES[join.reason as Exclude<RoomRefusal, "not_allowed">].description} />
        </div>
      )}
    </div>
  );
}
