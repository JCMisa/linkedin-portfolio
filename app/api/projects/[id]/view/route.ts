import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { recordProjectView } from "@/features/projects/lib/view-recorder";
import { getProjectById } from "@/features/projects/queries";

/**
 * POST /api/projects/:id/view — records a deduplicated project impression
 * (at most one per visitor per project per hour; bots ignored).
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const project = await getProjectById(id);
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const headers = new Headers(req.headers);
  after(() => recordProjectView({ headers }, id));
  return new NextResponse(null, { status: 204 });
}
