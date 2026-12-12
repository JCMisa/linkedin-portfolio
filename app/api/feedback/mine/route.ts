import { getFeedbackByUser } from "@/features/feedback/queries";
import { jsonPrivate } from "@/lib/api-route";
import { getSessionUser } from "@/lib/auth";

/** GET /api/feedback/mine: the signed-in user's own feedback, or null. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return jsonPrivate({ error: "Unauthorized" }, { status: 401 });
  }
  return jsonPrivate(await getFeedbackByUser(user.id));
}
