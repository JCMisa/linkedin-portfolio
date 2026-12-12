"use server";

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { ChatLogs } from "@/db/schema";
import { ActionError } from "@/lib/errors";
import { authActionClient } from "@/lib/safe-action";
import { chatLogIdSchema } from "./schemas";

/** Member removes one of their own saved chatbot questions. */
export const deleteChatLog = authActionClient
  .inputSchema(chatLogIdSchema)
  .action(async ({ parsedInput: { id }, ctx: { user } }) => {
    const [row] = await db
      .delete(ChatLogs)
      .where(and(eq(ChatLogs.id, id), eq(ChatLogs.userId, user.id)))
      .returning({ id: ChatLogs.id });
    if (!row) throw new ActionError("Question not found.");
    return row;
  });

/** Member removes all of their own saved chatbot questions. */
export const clearChatHistory = authActionClient.action(
  async ({ ctx: { user } }) => {
    const rows = await db
      .delete(ChatLogs)
      .where(eq(ChatLogs.userId, user.id))
      .returning({ id: ChatLogs.id });
    return { deleted: rows.length };
  },
);
