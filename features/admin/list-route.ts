import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { assertOwner } from "./guard";

/**
 * GET handler for an /api/admin/* list: checks the owner (anyone else gets
 * a 404, as on /admin, even for a malformed query), validates the query
 * string, then returns the next batch. The admin queries check again.
 */
export function adminListRoute<S extends z.ZodType, R>(
  schema: S,
  fetchPage: (query: z.output<S>) => Promise<R>,
) {
  return async function GET(req: NextRequest) {
    await assertOwner();
    const parsed = schema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams),
    );
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid query" }, { status: 400 });
    }
    return NextResponse.json(await fetchPage(parsed.data), {
      headers: { "Cache-Control": "private, no-store" },
    });
  };
}
