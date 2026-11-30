import { NextResponse } from "next/server";
import { getConcernsByUser } from "@/features/concerns/queries";
import { getSessionUser } from "@/lib/auth";

/** GET /api/concerns/mine: the signed-in user's own messages and voice calls (latest 20). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await getConcernsByUser(user.id));
}
