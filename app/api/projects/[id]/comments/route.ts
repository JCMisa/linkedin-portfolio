import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  COMMENT_SORTS,
  DEFAULT_COMMENT_SORT,
} from "@/features/projects/constants";
import {
  getProjectComments,
  getProjectCommentsFirstPage,
  getProjectCommentsPage,
} from "@/features/projects/queries";
import { jsonPrivate } from "@/lib/api-route";
import { getSessionUser, toViewer } from "@/lib/auth";
import {
  keysetPattern,
  relevantKeysetPattern,
  UUID_PATTERN,
} from "@/lib/keyset";

const RECENT_CURSOR = keysetPattern(UUID_PATTERN);
const RELEVANT_CURSOR = relevantKeysetPattern(UUID_PATTERN);

const querySchema = z
  .object({
    sort: z.enum(COMMENT_SORTS).default(DEFAULT_COMMENT_SORT),
    cursor: z.string().optional(),
  })
  .refine(
    ({ sort, cursor }) =>
      !cursor ||
      (sort === "relevant"
        ? RELEVANT_CURSOR.test(cursor)
        : RECENT_CURSOR.test(cursor)),
    { message: "Invalid cursor" },
  );

/**
 * GET /api/projects/:id/comments?sort&cursor — top-level comments, sorted by
 * relevance (default) or recency, 10 per batch, each with its reply count and
 * newest reply. Without a cursor: the first batch plus `total`. Hidden
 * comments' text is withheld unless the viewer is the owner or the comment's
 * author.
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

  const { cursor, sort } = query.data;
  const user = await getSessionUser();
  const viewer = user && toViewer(user);
  if (cursor) {
    const page = await getProjectCommentsPage(
      id,
      cursor,
      viewer,
      undefined,
      sort,
    );
    return viewer ? jsonPrivate(page) : NextResponse.json(page);
  }
  // Signed-out visitors share one cached first batch
  return viewer
    ? jsonPrivate(await getProjectCommentsFirstPage(id, viewer, sort))
    : NextResponse.json(await getProjectComments(id, sort));
}
