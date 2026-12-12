import { NextResponse, type NextRequest } from "next/server";
import { searchProjectsPage } from "@/features/projects/queries";
import { projectsQuerySchema } from "@/features/projects/schemas";

/** GET /api/projects/search?q&category&cursor&limit — one page of the grid. */
export async function GET(req: NextRequest) {
  const parsed = projectsQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  }
  return NextResponse.json(await searchProjectsPage(parsed.data));
}
