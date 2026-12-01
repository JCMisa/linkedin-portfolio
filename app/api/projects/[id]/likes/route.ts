import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { REACTION_TYPES } from "@/features/projects/constants";
import { getProjectLikesPage } from "@/features/projects/queries";
import { keysetPattern, UUID_PATTERN } from "@/lib/keyset";

const querySchema = z.object({
  cursor: z.string().regex(keysetPattern(UUID_PATTERN)).optional(),
  type: z.enum(REACTION_TYPES).optional(),
});

/**
 * GET /api/projects/:id/likes?cursor&type — who reacted to a project, newest
 * first, 20 per batch; the first batch includes the counts per reaction.
 * Public profile fields only (name, picture, role label).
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
  const { cursor, type } = query.data;
  return NextResponse.json(await getProjectLikesPage(id, cursor, { type }));
}
