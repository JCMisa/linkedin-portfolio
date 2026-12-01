import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getProjectComments,
  getProjectCommentsPage,
} from "@/features/projects/queries";
import { keysetPattern, UUID_PATTERN } from "@/lib/keyset";

const querySchema = z.object({
  cursor: z.string().regex(keysetPattern(UUID_PATTERN)).optional(),
});

/**
 * GET /api/projects/:id/comments?cursor — newest first, 10 per batch.
 * Without a cursor: the first batch plus `total`.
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
  return NextResponse.json(
    cursor
      ? await getProjectCommentsPage(id, cursor)
      : await getProjectComments(id),
  );
}
