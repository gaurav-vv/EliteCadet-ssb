import type { Metadata } from "next";
import { RoomPage } from "@/components/rooms/room-page";

export const metadata: Metadata = { title: "Session room" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RoomPage sessionId={id} backHref="/student/sessions" />;
}
