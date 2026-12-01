import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getProjectLikesPage } from "@/features/projects/queries";
import { keysetPattern, UUID_PATTERN } from "@/lib/keyset";

const querySchema = z.object({
  cursor: z.string().regex(keysetPattern(UUID_PATTERN)).optional(),
});

/**
 * GET /api/projects/:id/likes?cursor — who liked a project, newest first,
 * 20 per batch. Public profile fields only (name, picture, role label).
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
  return NextResponse.json(await getProjectLikesPage(id, query.data.cursor));
}
