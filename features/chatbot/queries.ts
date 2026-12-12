import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { ChatLogs } from "@/db/schema";
import type { ChatOutcome } from "./constants";

export type OwnChatLog = {
  id: string;
  question: string;
  outcome: ChatOutcome;
  createdAt: Date;
};

const OWN_CHAT_LOG_LIMIT = 50;

/**
 * The signed-in visitor's own saved chatbot questions, newest first
 * (per-user: never cached).
 */
export async function getMyChatLogs(
  userId: number,
  limit = OWN_CHAT_LOG_LIMIT,
): Promise<OwnChatLog[]> {
  return db
    .select({
      id: ChatLogs.id,
      question: ChatLogs.question,
      outcome: ChatLogs.outcome,
      createdAt: ChatLogs.createdAt,
    })
    .from(ChatLogs)
    .where(eq(ChatLogs.userId, userId))
    .orderBy(desc(ChatLogs.createdAt), desc(ChatLogs.id))
    .limit(limit);
}
