import { NextResponse } from "next/server";
import { getMyNotifications } from "@/features/notifications/queries";
import { getSessionUser } from "@/lib/auth";

/** GET /api/notifications: the signed-in user's bell (401 when signed out). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }
  return NextResponse.json(await getMyNotifications(user), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
