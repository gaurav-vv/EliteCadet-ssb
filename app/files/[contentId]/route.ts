import { NextResponse, type NextRequest } from "next/server";
import { getFileLink } from "@/lib/server/content/file-service";

// Opens an item's file: a fresh short-lived signed link, only for someone who
// may read the item (RLS on contents and on Storage). Never cached.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ contentId: string }> }) {
  const { contentId } = await params;
  const link = await getFileLink(contentId);
  if (!link.ok || !link.data) {
    return new NextResponse("This file isn't available.", { status: 404, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
  }
  return NextResponse.redirect(link.data.url, { status: 303, headers: { "Cache-Control": "no-store" } });
}
