import { afterAll, describe, expect, it, vi } from "vitest";
import { ChatLogs } from "@/db/schema";
import { CHAT_DAILY_GLOBAL_LIMIT } from "@/features/chatbot/constants";
import { closePool, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";
import { getChatbotAnalytics, getChatbotLogsPage } from "./chatbot-queries";

vi.mock("./guard", () => ({ assertOwner: async () => ({}) }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/redis", () => ({
  redis: {
    get: vi.fn(async () => 17),
  },
}));

afterAll(() => closePool());

type Tx = Parameters<Parameters<typeof withRollback>[0]>[0];

function allowBatch(tx: Tx) {
  Object.assign(tx, {
    batch: (queries: PromiseLike<unknown>[]) => Promise.all(queries),
  });
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

describe("admin chatbot analytics", () => {
  it("computes windowed KPIs, unique chatters, daily series, and Redis usage", () =>
    withRollback(async (tx) => {
      allowBatch(tx);
      const { users } = await seed(tx);
      const { alice, bob } = users;

      await tx.insert(ChatLogs).values([
        { userId: alice.id, question: "Q1", outcome: "answered" },
        { userId: alice.id, question: "Q2", outcome: "refused" },
        { userId: bob.id, question: "Q3", outcome: "rate_limited" },
        { userId: bob.id, question: "Q4", outcome: "error" },
        // Previous 7-day window
        {
          userId: alice.id,
          question: "Prev",
          outcome: "answered",
          createdAt: daysAgo(10),
        },
        // Older than 14 days (all time only)
        {
          userId: bob.id,
          question: "Old",
          outcome: "answered",
          createdAt: daysAgo(40),
        },
      ]);

      const data = await getChatbotAnalytics(7);
      expect(data.days).toHaveLength(7);
      expect(data.totals.answered).toEqual({
        current: 1,
        previous: 1,
        total: 3,
      });
      expect(data.totals.refused).toEqual({
        current: 1,
        previous: 0,
        total: 1,
      });
      expect(data.totals.rate_limited).toEqual({
        current: 1,
        previous: 0,
        total: 1,
      });
      expect(data.totals.error).toEqual({
        current: 1,
        previous: 0,
        total: 1,
      });
      expect(data.uniqueChatters).toEqual({
        current: 2,
        previous: 1,
        total: 2,
      });
      expect(data.todayGlobalUsed).toBe(17);
      expect(data.todayGlobalLimit).toBe(CHAT_DAILY_GLOBAL_LIMIT);

      for (const outcome of [
        "answered",
        "refused",
        "rate_limited",
        "error",
      ] as const) {
        expect(data.daily[outcome]).toHaveLength(7);
        expect(data.daily[outcome].reduce((n, v) => n + v, 0)).toBe(
          data.totals[outcome].current,
        );
      }
    }));

  it("paginates logs with keyset cursor and filters by outcome", () =>
    withRollback(async (tx) => {
      const { users } = await seed(tx);
      const { alice, bob } = users;

      await tx.insert(ChatLogs).values([
        {
          userId: alice.id,
          question: "First",
          outcome: "answered",
          createdAt: new Date("2099-01-01T00:00:01.000Z"),
        },
        {
          userId: bob.id,
          question: "Second",
          outcome: "refused",
          createdAt: new Date("2099-01-01T00:00:02.000Z"),
        },
        {
          userId: alice.id,
          question: "Third",
          outcome: "answered",
          createdAt: new Date("2099-01-01T00:00:03.000Z"),
        },
      ]);

      const page1 = await getChatbotLogsPage({ limit: 2 });
      expect(page1.items.map((i) => i.question)).toEqual(["Third", "Second"]);
      expect(page1.items[0].userId).toBe(alice.id);
      expect(page1.items[0].userName).toBe("Test alice");
      expect(page1.nextCursor).toBeTruthy();

      const page2 = await getChatbotLogsPage({
        limit: 2,
        cursor: page1.nextCursor!,
      });
      expect(page2.items.map((i) => i.question)).toEqual(["First"]);
      expect(page2.nextCursor).toBeNull();

      const filtered = await getChatbotLogsPage({ outcome: "refused" });
      expect(filtered.items.map((i) => i.question)).toEqual(["Second"]);
    }));
});
