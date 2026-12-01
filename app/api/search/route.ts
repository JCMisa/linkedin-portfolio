import { NextResponse } from "next/server";
import { getSearchIndex } from "@/features/search/queries";

/** GET /api/search: the public search index (filtered in the browser). */
export async function GET() {
  return NextResponse.json(await getSearchIndex());
}
