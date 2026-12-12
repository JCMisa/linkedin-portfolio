import "server-only";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";
import { ChatLogs, Users } from "@/db/schema";
import {
  CHAT_DAILY_GLOBAL_LIMIT,
  CHAT_OUTCOMES,
  type ChatOutcome,
} from "@/features/chatbot/constants";
import { chatGlobalDailyKey } from "@/features/chatbot/lib/quota";
import { afterCursor, cursorTime, toPage } from "@/lib/keyset";
import { redis } from "@/lib/redis";
import type { AdminRange, ChatbotOutcomeFilter } from "./constants";
import { assertOwner } from "./guard";
import type { PeriodCount } from "./queries";
import {
  countWhere,
  inCurrent,
  inPrevious,
  lastLocalDays,
  localDate,
  toSeries,
} from "./sql";

export type ChatbotAnalyticsData = {
  range: AdminRange;
  generatedAt: Date;
  days: string[];
  totals: Record<ChatOutcome, PeriodCount>;
  uniqueChatters: PeriodCount;
  daily: Record<ChatOutcome, number[]>;
  todayGlobalUsed: number;
  todayGlobalLimit: number;
};

export type ChatbotLogItem = {
  id: string;
  question: string;
  outcome: ChatOutcome;
  createdAt: Date;
  userId: number;
  userName: string;
  userImage: string | null;
};

function outcomePeriod(outcome: ChatOutcome, days: number) {
  const isOutcome = eq(ChatLogs.outcome, outcome);
  return {
    total: countWhere(isOutcome),
    current: countWhere(and(isOutcome, inCurrent(ChatLogs.createdAt, days))!),
    previous: countWhere(and(isOutcome, inPrevious(ChatLogs.createdAt, days))!),
  };
}

async function readTodayGlobalUsage(): Promise<number> {
  try {
    const raw = await redis.get<number | string | null>(chatGlobalDailyKey());
    return Math.max(0, Number(raw ?? 0) || 0);
  } catch (error) {
    console.error("[admin:chatbot] Redis global usage read failed", error);
    return 0;
  }
}

/**
 * Windowed chatbot KPIs, unique chatters, daily series, and today's Manila
 * global Redis quota usage. Owner-only and uncached.
 */
export async function getChatbotAnalytics(
  range: AdminRange,
): Promise<ChatbotAnalyticsData> {
  await assertOwner();
  await connection();

  const days = range;
  const currentCond = inCurrent(ChatLogs.createdAt, days);
  const previousCond = inPrevious(ChatLogs.createdAt, days);

  const [[summaryRows, chatterRows, dailyRows], todayGlobalUsed] =
    await Promise.all([
      db.batch([
        db
          .select({
            answered: outcomePeriod("answered", days),
            refused: outcomePeriod("refused", days),
            rate_limited: outcomePeriod("rate_limited", days),
            error: outcomePeriod("error", days),
          })
          .from(ChatLogs),
        db
          .select({
            total: sql<number>`count(distinct ${ChatLogs.userId})`.mapWith(
              Number,
            ),
            current:
              sql<number>`count(distinct ${ChatLogs.userId}) filter (where ${currentCond})`.mapWith(
                Number,
              ),
            previous:
              sql<number>`count(distinct ${ChatLogs.userId}) filter (where ${previousCond})`.mapWith(
                Number,
              ),
          })
          .from(ChatLogs),
        db
          .select({
            day: sql<string>`to_char(${localDate(ChatLogs.createdAt)}, 'YYYY-MM-DD')`,
            outcome: ChatLogs.outcome,
            n: count(),
          })
          .from(ChatLogs)
          .where(currentCond)
          .groupBy(sql`1`, ChatLogs.outcome),
      ]),
      readTodayGlobalUsage(),
    ]);

  const emptyCount: PeriodCount = { total: 0, current: 0, previous: 0 };
  const summary = summaryRows[0];
  const windowDays = lastLocalDays(days);

  const totals = Object.fromEntries(
    CHAT_OUTCOMES.map((outcome) => [outcome, summary?.[outcome] ?? emptyCount]),
  ) as Record<ChatOutcome, PeriodCount>;

  const daily = Object.fromEntries(
    CHAT_OUTCOMES.map((outcome) => [
      outcome,
      toSeries(
        windowDays,
        dailyRows.filter((row) => row.outcome === outcome),
      ),
    ]),
  ) as Record<ChatOutcome, number[]>;

  return {
    range,
    generatedAt: new Date(),
    days: windowDays,
    totals,
    uniqueChatters: chatterRows[0] ?? emptyCount,
    daily,
    todayGlobalUsed,
    todayGlobalLimit: CHAT_DAILY_GLOBAL_LIMIT,
  };
}

const CHATBOT_PAGE_SIZE = 30;

/** Keyset-paginated visitor chatbot questions, newest first. */
export async function getChatbotLogsPage({
  outcome = "all",
  cursor,
  limit = CHATBOT_PAGE_SIZE,
}: {
  outcome?: ChatbotOutcomeFilter;
  cursor?: string;
  limit?: number;
} = {}) {
  await assertOwner();
  await connection();

  const rows = await db
    .select({
      id: ChatLogs.id,
      question: ChatLogs.question,
      outcome: ChatLogs.outcome,
      createdAt: ChatLogs.createdAt,
      createdAtKey: cursorTime(ChatLogs.createdAt),
      userId: Users.id,
      userName: Users.name,
      userImage: Users.image,
    })
    .from(ChatLogs)
    .innerJoin(Users, eq(Users.id, ChatLogs.userId))
    .where(
      and(
        outcome === "all" ? undefined : eq(ChatLogs.outcome, outcome),
        afterCursor(cursor, ChatLogs.createdAt, ChatLogs.id),
      ),
    )
    .orderBy(desc(ChatLogs.createdAt), desc(ChatLogs.id))
    .limit(limit + 1);

  const page = toPage(rows, limit, (r) => `${r.createdAtKey}|${r.id}`);
  return {
    items: page.items.map(({ createdAtKey: _key, ...row }) => row),
    nextCursor: page.nextCursor,
  };
}
