import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getProjectComments,
  getProjectCommentsFirstPage,
  getProjectCommentsPage,
} from "@/features/projects/queries";
import { getSessionUser, toViewer } from "@/lib/auth";
import { keysetPattern, UUID_PATTERN } from "@/lib/keyset";

const querySchema = z.object({
  cursor: z.string().regex(keysetPattern(UUID_PATTERN)).optional(),
});

/**
 * GET /api/projects/:id/comments?cursor — top-level comments, newest first,
 * 10 per batch, each with its reply count and newest reply. Without a
 * cursor: the first batch plus `total`. Hidden comments' text is withheld
 * unless the viewer is the owner or the comment's author.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const query = querySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams),
  );
  if (!z.uuid().safeParse(id).success || !query.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { cursor } = query.data;
  const user = await getSessionUser();
  const viewer = user && toViewer(user);
  if (cursor) {
    return NextResponse.json(await getProjectCommentsPage(id, cursor, viewer));
  }
  // Signed-out visitors share one cached first batch
  return NextResponse.json(
    viewer
      ? await getProjectCommentsFirstPage(id, viewer)
      : await getProjectComments(id),
  );
}
