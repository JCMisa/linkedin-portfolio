import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { ChatLogs } from "@/db/schema";
import { closePool, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";
import {
  clearChatHistoryForUser,
  deleteChatLogForUser,
} from "./history-writes";

afterAll(() => closePool());

describe("chatbot history writes", () => {
  it("deletes a user's own log and refuses to delete another member's row", () =>
    withRollback(async (tx) => {
      const { users } = await seed(tx);
      const [aliceLog, bobLog] = await tx
        .insert(ChatLogs)
        .values([
          {
            userId: users.alice.id,
            question: "Alice question",
            outcome: "answered",
          },
          {
            userId: users.bob.id,
            question: "Bob question",
            outcome: "answered",
          },
        ])
        .returning({ id: ChatLogs.id });

      // Alice cannot delete Bob's log
      await expect(
        deleteChatLogForUser(users.alice.id, bobLog.id),
      ).resolves.toBeNull();

      // Alice can delete her own log
      await expect(
        deleteChatLogForUser(users.alice.id, aliceLog.id),
      ).resolves.toEqual({ id: aliceLog.id });

      const remainingAlice = await tx
        .select()
        .from(ChatLogs)
        .where(eq(ChatLogs.userId, users.alice.id));
      const remainingBob = await tx
        .select()
        .from(ChatLogs)
        .where(eq(ChatLogs.userId, users.bob.id));

      expect(remainingAlice).toHaveLength(0);
      expect(remainingBob).toHaveLength(1);
    }));

  it("clears only the caller's chat history", () =>
    withRollback(async (tx) => {
      const { users } = await seed(tx);
      await tx.insert(ChatLogs).values([
        { userId: users.alice.id, question: "Q1", outcome: "answered" },
        { userId: users.alice.id, question: "Q2", outcome: "refused" },
        { userId: users.bob.id, question: "Q3", outcome: "answered" },
      ]);

      await expect(clearChatHistoryForUser(users.alice.id)).resolves.toEqual({
        deleted: 2,
      });

      const remainingAlice = await tx
        .select()
        .from(ChatLogs)
        .where(eq(ChatLogs.userId, users.alice.id));
      const remainingBob = await tx
        .select()
        .from(ChatLogs)
        .where(eq(ChatLogs.userId, users.bob.id));

      expect(remainingAlice).toHaveLength(0);
      expect(remainingBob).toHaveLength(1);
    }));
});
