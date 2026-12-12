import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCommentThread } from "@/features/projects/queries";
import { jsonPrivate } from "@/lib/api-route";
import { getSessionUser, toViewer } from "@/lib/auth";

/**
 * GET /api/comments/:id — the thread a comment or reply belongs to, for
 * links that point at it. 404 once the comment is deleted. Hidden text is
 * withheld as in the other comment reads.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const user = await getSessionUser();
  const linked = await getCommentThread(id, user && toViewer(user));
  if (!linked) {
    return NextResponse.json({ error: "Comment not found" }, { status: 404 });
  }
  return user ? jsonPrivate(linked) : NextResponse.json(linked);
}
