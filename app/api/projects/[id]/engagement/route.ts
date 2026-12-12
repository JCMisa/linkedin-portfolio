import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getProjectEngagement,
  getPublicProjectEngagement,
} from "@/features/projects/queries";
import { jsonPrivate } from "@/lib/api-route";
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
  return user
    ? jsonPrivate(await getProjectEngagement(id, user.id))
    : NextResponse.json(await getPublicProjectEngagement(id));
}
