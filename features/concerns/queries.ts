import "server-only";
import { count, desc, eq, isNotNull, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { ContactInquiries, Concerns } from "@/db/schema";
import type { ConcernTopic } from "./constants";

/** The signed-in user's own messages (per-user: never cached). */
export async function getConcernsByUser(userId: number) {
  return db
    .select({
      id: Concerns.id,
      topic: Concerns.topic,
      subject: Concerns.subject,
      message: Concerns.message,
      status: Concerns.status,
      createdAt: Concerns.createdAt,
    })
    .from(Concerns)
    .where(eq(Concerns.userId, userId))
    .orderBy(desc(Concerns.createdAt))
    .limit(20);
}
export type OwnConcern = Awaited<ReturnType<typeof getConcernsByUser>>[number];

/** Cache tag for the public message stats on /contact. */
export const CONCERNS_TAG = "concerns";

export type ConcernStats = {
  total: number;
  resolved: number;
  voiceCalls: number;
  /** Median hours from sent to resolved, or null before anything is resolved. */
  medianResolveHours: number | null;
  byTopic: { topic: ConcernTopic; count: number }[];
};

/**
 * Public, aggregate-only numbers for the contact page (no names, no text).
 * Refreshed when a message is sent, updated or deleted.
 */
export async function getConcernStats(): Promise<ConcernStats> {
  "use cache";
  cacheTag(CONCERNS_TAG);
  cacheLife("hours");

  const [topics, [resolution], [voice]] = await Promise.all([
    db
      .select({
        topic: Concerns.topic,
        count: count(),
        resolved:
          sql<number>`count(*) filter (where ${Concerns.status} = 'resolved')`.mapWith(
            Number,
          ),
      })
      .from(Concerns)
      .groupBy(Concerns.topic),
    db
      .select({
        median: sql<
          number | null
        >`percentile_cont(0.5) within group (order by extract(epoch from (${Concerns.resolvedAt} - ${Concerns.createdAt})) / 3600)`,
      })
      .from(Concerns)
      .where(isNotNull(Concerns.resolvedAt)),
    db.select({ count: count() }).from(ContactInquiries),
  ]);

  return {
    total: topics.reduce((sum, t) => sum + t.count, 0),
    resolved: topics.reduce((sum, t) => sum + t.resolved, 0),
    voiceCalls: voice?.count ?? 0,
    medianResolveHours:
      resolution?.median == null ? null : Number(resolution.median),
    byTopic: topics
      .map(({ topic, count }) => ({ topic, count }))
      .sort((a, b) => b.count - a.count),
  };
}
