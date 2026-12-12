import { getMyChatLogs } from "@/features/chatbot/queries";
import { jsonPrivate } from "@/lib/api-route";
import { getSessionUser } from "@/lib/auth";

/** GET /api/chat/history — the signed-in visitor's own saved chatbot questions. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return jsonPrivate({ error: "Unauthorized" }, { status: 401 });
  }
  return jsonPrivate(await getMyChatLogs(user.id));
}
