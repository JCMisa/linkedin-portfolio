import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCommentRepliesPage } from "@/features/projects/queries";
import { getSessionUser, toViewer } from "@/lib/auth";
import { keysetPattern, UUID_PATTERN } from "@/lib/keyset";

const querySchema = z.object({
  cursor: z.string().regex(keysetPattern(UUID_PATTERN)).optional(),
});

/**
 * GET /api/comments/:id/replies?cursor — a comment's replies, oldest first,
 * 10 per batch. Hidden replies' text is withheld unless the viewer is the
 * owner or the reply's author.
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

  const user = await getSessionUser();
  return NextResponse.json(
    await getCommentRepliesPage(id, query.data.cursor, user && toViewer(user)),
  );
}
