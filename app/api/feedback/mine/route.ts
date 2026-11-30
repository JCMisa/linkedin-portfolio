import { NextResponse } from "next/server";
import { getFeedbackByUser } from "@/features/feedback/queries";
import { getSessionUser } from "@/lib/auth";

/** GET /api/feedback/mine: the signed-in user's own feedback, or null. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await getFeedbackByUser(user.id));
}
