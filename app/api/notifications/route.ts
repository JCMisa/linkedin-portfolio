import { getMyNotifications } from "@/features/notifications/queries";
import { jsonPrivate } from "@/lib/api-route";
import { getSessionUser } from "@/lib/auth";

/** GET /api/notifications: the signed-in user's bell (401 when signed out). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return jsonPrivate({ error: "Please sign in." }, { status: 401 });
  }
  return jsonPrivate(await getMyNotifications(user));
}
