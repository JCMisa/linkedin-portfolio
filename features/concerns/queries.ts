import "server-only";
import { count, desc, eq, isNotNull, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { ContactInquiries, Concerns } from "@/db/schema";
import { voiceCallStatus } from "@/features/contact/queries";
import type { ConcernStatus, ConcernTopic } from "./constants";

/** One thing the signed-in user sent: a form message or a voice call. */
export type OwnConcern = {
  kind: "message" | "call";
  id: string;
  subject: string;
  /** Contact-form topic; null for voice calls. */
  topic: ConcernTopic | null;
  status: ConcernStatus;
  createdAt: Date;
};

const OWN_LIMIT = 20;

/**
 * The signed-in user's own messages and voice calls, newest first
 * (per-user: never cached). No message text or transcript: the list only
 * needs a title and a status.
 */
export async function getConcernsByUser(userId: number): Promise<OwnConcern[]> {
  const [messages, calls] = await db.batch([
    db
      .select({
        id: Concerns.id,
        subject: Concerns.subject,
        topic: Concerns.topic,
        status: Concerns.status,
        createdAt: Concerns.createdAt,
      })
      .from(Concerns)
      .where(eq(Concerns.userId, userId))
      .orderBy(desc(Concerns.createdAt))
      .limit(OWN_LIMIT),
    db
      .select({
        id: ContactInquiries.id,
        purpose: ContactInquiries.purpose,
        status: voiceCallStatus,
        createdAt: ContactInquiries.createdAt,
      })
      .from(ContactInquiries)
      .where(eq(ContactInquiries.userId, userId))
      .orderBy(desc(ContactInquiries.createdAt))
      .limit(OWN_LIMIT),
  ]);

  return [
    ...messages.map((m) => ({ kind: "message" as const, ...m })),
    ...calls.map((c) => ({
      kind: "call" as const,
      id: c.id,
      subject: c.purpose || "Voice call",
      topic: null,
      status: c.status,
      createdAt: c.createdAt,
    })),
  ]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, OWN_LIMIT);
}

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
