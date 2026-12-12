import { getConcernsByUser } from "@/features/concerns/queries";
import { jsonPrivate } from "@/lib/api-route";
import { getSessionUser } from "@/lib/auth";

/** GET /api/concerns/mine: the signed-in user's own messages and voice calls (latest 20). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return jsonPrivate({ error: "Unauthorized" }, { status: 401 });
  }
  return jsonPrivate(await getConcernsByUser(user.id));
}
