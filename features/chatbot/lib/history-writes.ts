import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { ChatLogs } from "@/db/schema";

/** Delete one saved chatbot question owned by `userId`. Returns deleted id or null. */
export async function deleteChatLogForUser(
  userId: number,
  logId: string,
): Promise<{ id: string } | null> {
  const [row] = await db
    .delete(ChatLogs)
    .where(and(eq(ChatLogs.id, logId), eq(ChatLogs.userId, userId)))
    .returning({ id: ChatLogs.id });
  return row ?? null;
}

/** Delete all saved chatbot questions owned by `userId`. Returns count deleted. */
export async function clearChatHistoryForUser(
  userId: number,
): Promise<{ deleted: number }> {
  const rows = await db
    .delete(ChatLogs)
    .where(eq(ChatLogs.userId, userId))
    .returning({ id: ChatLogs.id });
  return { deleted: rows.length };
}
