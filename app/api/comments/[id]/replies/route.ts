import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCommentRepliesPage } from "@/features/projects/queries";
import { jsonPrivate } from "@/lib/api-route";
import { getSessionUser, toViewer } from "@/lib/auth";
import { keysetPattern, UUID_PATTERN } from "@/lib/keyset";

const querySchema = z.object({
  cursor: z.string().regex(keysetPattern(UUID_PATTERN)).optional(),
  through: z.uuid().optional(),
});

/**
 * GET /api/comments/:id/replies?cursor&through — a comment's replies, oldest
 * first, 10 per batch (`through`: the first batch reaches that reply). Hidden replies' text is withheld unless the viewer is the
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

  const { cursor, through } = query.data;
  const user = await getSessionUser();
  const page = await getCommentRepliesPage(
    id,
    cursor,
    user && toViewer(user),
    undefined,
    through,
  );
  return user ? jsonPrivate(page) : NextResponse.json(page);
}
