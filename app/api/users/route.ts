import { jsonPrivate } from "@/lib/api-route";
import { getSessionUser, toViewer } from "@/lib/auth";

/**
 * GET /api/users: a minimal view of the signed-in user (id, name, image,
 * headline, isOwner), or `null` when signed out or before the Clerk webhook
 * has created the row. Never the email, Clerk id or credits.
 */
export async function GET() {
  const user = await getSessionUser();
  return jsonPrivate(user ? toViewer(user) : null);
}
