"use server";

import { ActionError } from "@/lib/errors";
import { authActionClient } from "@/lib/safe-action";
import {
  clearChatHistoryForUser,
  deleteChatLogForUser,
} from "./lib/history-writes";
import { chatLogIdSchema } from "./schemas";

/** Member removes one of their own saved chatbot questions. */
export const deleteChatLog = authActionClient
  .inputSchema(chatLogIdSchema)
  .action(async ({ parsedInput: { id }, ctx: { user } }) => {
    const row = await deleteChatLogForUser(user.id, id);
    if (!row) throw new ActionError("Question not found.");
    return row;
  });

/** Member removes all of their own saved chatbot questions. */
export const clearChatHistory = authActionClient.action(
  async ({ ctx: { user } }) => clearChatHistoryForUser(user.id),
);
