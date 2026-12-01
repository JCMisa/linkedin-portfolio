import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getProjectEngagement,
  getPublicProjectEngagement,
} from "@/features/projects/queries";
import { getSessionUser } from "@/lib/auth";

/**
 * GET /api/projects/:id/engagement — reaction totals, share count and the
 * viewer's own reaction.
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
  // Signed-out visitors share one cached answer
  return NextResponse.json(
    user
      ? await getProjectEngagement(id, user.id)
      : await getPublicProjectEngagement(id),
  );
}
