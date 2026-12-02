import "server-only";
import { and, asc, count, desc, eq, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { connection } from "next/server";
import { db } from "@/db";
import {
  Comments,
  Concerns,
  ContactInquiries,
  Feedback,
  Likes,
  Projects,
  ProjectShares,
  ResumeDownloads,
  Resumes,
  Users,
} from "@/db/schema";
import type {
  ConcernStatus,
  ConcernTopic,
} from "@/features/concerns/constants";
import type { FeedbackStatus } from "@/features/feedback/constants";
import type { ReactionType } from "@/features/projects/constants";
import { activityVerb } from "@/features/projects/lib/post";
import { afterCursor, cursorTime, toPage } from "@/lib/keyset";
import { assertOwner } from "./guard";
import { ADMIN_TIME_ZONE, type AdminRange, type MetricKey } from "./constants";

/*
 * Owner-only reads for /admin. Never cached: the owner expects live numbers,
 * and each call re-checks the session (assertOwner) before touching the DB.
 *
 * Days are bucketed in the owner's time zone. Timestamps are stored as UTC
 * wall time (`timestamp` without zone), hence `at time zone 'UTC'` first.
 * The zone is inlined (not a bind parameter) so GROUP BY sees one expression.
 */
const TZ = sql.raw(`'${ADMIN_TIME_ZONE}'`);
const localDate = (col: PgColumn) =>
  sql`((${col} at time zone 'UTC') at time zone ${TZ})::date`;
const today = sql`(now() at time zone ${TZ})::date`;

/** Rows from the last `days` local days, today included. */
const inCurrent = (col: PgColumn, days: number) =>
  sql`${localDate(col)} > ${today} - ${days}::int`;
/** The `days` local days before the current window. */
const inPrevious = (col: PgColumn, days: number) =>
  sql`${localDate(col)} <= ${today} - ${days}::int and ${localDate(col)} > ${today} - ${days * 2}::int`;

const countWhere = (condition: SQL) =>
  sql<number>`count(*) filter (where ${condition})`.mapWith(Number);

/** All-time, current-window and previous-window counts for one table. */
function periodCounts(col: PgColumn, days: number) {
  return {
    total: count(),
    current: countWhere(inCurrent(col, days)),
    previous: countWhere(inPrevious(col, days)),
  };
}

/** Per-day counts in the current window, as YYYY-MM-DD → count. */
function dailyCounts(col: PgColumn) {
  return {
    day: sql<string>`to_char(${localDate(col)}, 'YYYY-MM-DD')`,
    n: count(),
  };
}

export type PeriodCount = { total: number; current: number; previous: number };

export type AdminOverview = {
  range: AdminRange;
  /** When these numbers were read (for "2h ago" labels). */
  generatedAt: Date;
  /** Local dates (YYYY-MM-DD) of the window, oldest first. */
  days: string[];
  totals: Record<MetricKey, PeriodCount>;
  daily: Record<MetricKey, number[]>;
  resumes: {
    id: string;
    title: string;
    isDefault: boolean;
    views: number;
    downloads: number;
  }[];
  concernStatus: Record<ConcernStatus, number>;
  topics: { topic: ConcernTopic; count: number }[];
  voice: { total: number; unreviewed: number };
  feedback: {
    byStatus: Record<FeedbackStatus, number>;
    ratings: { rating: number; count: number }[];
    average: number | null;
  };
  topProjects: {
    id: string;
    title: string;
    reactions: number;
    comments: number;
    shares: number;
  }[];
  activity: ActivityItem[];
};

export type ActivityItem = {
  id: string;
  kind:
    | "member"
    | "reaction"
    | "comment"
    | "share"
    | "message"
    | "feedback"
    | "voice";
  who: string;
  image: string | null;
  text: string;
  at: Date;
};

/** Everything the Overview page shows, in a single round trip to Neon. */
export async function getAdminOverview(
  range: AdminRange,
): Promise<AdminOverview> {
  await assertOwner();
  await connection(); // "today" is request time, never prerendered

  const days = range;
  const viewOnly = eq(ResumeDownloads.action, "view");
  const downloadOnly = eq(ResumeDownloads.action, "download");

  const [
    usersCount,
    reactionsCount,
    commentsCount,
    sharesCount,
    concernsCount,
    voiceCount,
    viewsCount,
    downloadsCount,
    usersDaily,
    reactionsDaily,
    commentsDaily,
    sharesDaily,
    concernsDaily,
    voiceDaily,
    viewsDaily,
    downloadsDaily,
    resumeRows,
    statusRows,
    topicRows,
    feedbackStatusRows,
    ratingRows,
    reactionsByProject,
    commentsByProject,
    sharesByProject,
    recentUsers,
    recentReactions,
    recentComments,
    recentShares,
    recentConcerns,
    recentFeedback,
    recentVoice,
  ] = await db.batch([
    // Period totals
    db.select(periodCounts(Users.createdAt, days)).from(Users),
    db.select(periodCounts(Likes.createdAt, days)).from(Likes),
    db.select(periodCounts(Comments.createdAt, days)).from(Comments),
    db.select(periodCounts(ProjectShares.createdAt, days)).from(ProjectShares),
    db.select(periodCounts(Concerns.createdAt, days)).from(Concerns),
    db
      .select({
        ...periodCounts(ContactInquiries.createdAt, days),
        unreviewed: countWhere(
          sql`coalesce(${ContactInquiries.isReviewed}, false) = false`,
        ),
      })
      .from(ContactInquiries),
    db
      .select(periodCounts(ResumeDownloads.createdAt, days))
      .from(ResumeDownloads)
      .where(viewOnly),
    db
      .select(periodCounts(ResumeDownloads.createdAt, days))
      .from(ResumeDownloads)
      .where(downloadOnly),

    // Daily series
    db
      .select(dailyCounts(Users.createdAt))
      .from(Users)
      .where(inCurrent(Users.createdAt, days))
      .groupBy(sql`1`),
    db
      .select(dailyCounts(Likes.createdAt))
      .from(Likes)
      .where(inCurrent(Likes.createdAt, days))
      .groupBy(sql`1`),
    db
      .select(dailyCounts(Comments.createdAt))
      .from(Comments)
      .where(inCurrent(Comments.createdAt, days))
      .groupBy(sql`1`),
    db
      .select(dailyCounts(ProjectShares.createdAt))
      .from(ProjectShares)
      .where(inCurrent(ProjectShares.createdAt, days))
      .groupBy(sql`1`),
    db
      .select(dailyCounts(Concerns.createdAt))
      .from(Concerns)
      .where(inCurrent(Concerns.createdAt, days))
      .groupBy(sql`1`),
    db
      .select(dailyCounts(ContactInquiries.createdAt))
      .from(ContactInquiries)
      .where(inCurrent(ContactInquiries.createdAt, days))
      .groupBy(sql`1`),
    db
      .select(dailyCounts(ResumeDownloads.createdAt))
      .from(ResumeDownloads)
      .where(and(viewOnly, inCurrent(ResumeDownloads.createdAt, days)))
      .groupBy(sql`1`),
    db
      .select(dailyCounts(ResumeDownloads.createdAt))
      .from(ResumeDownloads)
      .where(and(downloadOnly, inCurrent(ResumeDownloads.createdAt, days)))
      .groupBy(sql`1`),

    // Resumes: views and downloads in the window, one row per resume
    db
      .select({
        id: Resumes.id,
        title: Resumes.title,
        isDefault: Resumes.isDefault,
        views: countWhere(
          sql`${ResumeDownloads.action} = 'view' and ${inCurrent(ResumeDownloads.createdAt, days)}`,
        ),
        downloads: countWhere(
          sql`${ResumeDownloads.action} = 'download' and ${inCurrent(ResumeDownloads.createdAt, days)}`,
        ),
      })
      .from(Resumes)
      .leftJoin(ResumeDownloads, eq(ResumeDownloads.resumeId, Resumes.id))
      .groupBy(Resumes.id)
      .orderBy(Resumes.sortOrder, Resumes.createdAt),

    // Messages: the whole backlog by status, topics in the window
    db
      .select({ status: Concerns.status, n: count() })
      .from(Concerns)
      .groupBy(Concerns.status),
    db
      .select({ topic: Concerns.topic, n: count() })
      .from(Concerns)
      .where(inCurrent(Concerns.createdAt, days))
      .groupBy(Concerns.topic),

    // Feedback (all time)
    db
      .select({ status: Feedback.status, n: count() })
      .from(Feedback)
      .groupBy(Feedback.status),
    db
      .select({ rating: Feedback.rating, n: count() })
      .from(Feedback)
      .groupBy(Feedback.rating),

    // Most engaged projects in the window
    db
      .select({ projectId: Likes.projectId, n: count() })
      .from(Likes)
      .where(inCurrent(Likes.createdAt, days))
      .groupBy(Likes.projectId),
    db
      .select({ projectId: Comments.projectId, n: count() })
      .from(Comments)
      .where(inCurrent(Comments.createdAt, days))
      .groupBy(Comments.projectId),
    db
      .select({ projectId: ProjectShares.projectId, n: count() })
      .from(ProjectShares)
      .where(inCurrent(ProjectShares.createdAt, days))
      .groupBy(ProjectShares.projectId),

    // Latest activity (merged and trimmed below)
    db
      .select({
        id: Users.id,
        who: Users.name,
        image: Users.image,
        at: Users.createdAt,
      })
      .from(Users)
      .orderBy(desc(Users.createdAt))
      .limit(ACTIVITY_LIMIT),
    // Few, so reactions (the most frequent event) don't crowd out the rest
    db
      .select({
        id: Likes.id,
        who: Users.name,
        image: Users.image,
        project: Projects.title,
        type: Likes.type,
        at: Likes.createdAt,
      })
      .from(Likes)
      .innerJoin(Users, eq(Users.id, Likes.userId))
      .innerJoin(Projects, eq(Projects.id, Likes.projectId))
      .orderBy(desc(Likes.createdAt))
      .limit(ACTIVITY_REACTIONS),
    db
      .select({
        id: Comments.id,
        who: Users.name,
        image: Users.image,
        project: Projects.title,
        isReply: sql<boolean>`${Comments.parentId} is not null`,
        at: Comments.createdAt,
      })
      .from(Comments)
      .innerJoin(Users, eq(Users.id, Comments.userId))
      .innerJoin(Projects, eq(Projects.id, Comments.projectId))
      .orderBy(desc(Comments.createdAt))
      .limit(ACTIVITY_LIMIT),
    // Signed-in shares only: an anonymous one has nobody to name
    db
      .select({
        id: ProjectShares.id,
        who: Users.name,
        image: Users.image,
        project: Projects.title,
        at: ProjectShares.createdAt,
      })
      .from(ProjectShares)
      .innerJoin(Users, eq(Users.id, ProjectShares.userId))
      .innerJoin(Projects, eq(Projects.id, ProjectShares.projectId))
      .orderBy(desc(ProjectShares.createdAt))
      .limit(ACTIVITY_LIMIT),
    db
      .select({
        id: Concerns.id,
        who: Concerns.name,
        image: Users.image,
        subject: Concerns.subject,
        at: Concerns.createdAt,
      })
      .from(Concerns)
      .innerJoin(Users, eq(Users.id, Concerns.userId))
      .orderBy(desc(Concerns.createdAt))
      .limit(ACTIVITY_LIMIT),
    db
      .select({
        id: Feedback.id,
        who: Users.name,
        image: Users.image,
        rating: Feedback.rating,
        at: Feedback.updatedAt,
      })
      .from(Feedback)
      .innerJoin(Users, eq(Users.id, Feedback.userId))
      .orderBy(desc(Feedback.updatedAt))
      .limit(ACTIVITY_LIMIT),
    db
      .select({
        id: ContactInquiries.id,
        who: ContactInquiries.visitorName,
        purpose: ContactInquiries.purpose,
        at: ContactInquiries.createdAt,
      })
      .from(ContactInquiries)
      .orderBy(desc(ContactInquiries.createdAt))
      .limit(ACTIVITY_LIMIT),
  ]);

  const windowDays = lastLocalDays(days);
  const toSeries = (rows: { day: string; n: number }[]) => {
    const byDay = new Map(rows.map((r) => [r.day, r.n]));
    return windowDays.map((day) => byDay.get(day) ?? 0);
  };
  const sumSeries = (a: number[], b: number[]) => a.map((n, i) => n + b[i]);
  const one = (rows: PeriodCount[]) =>
    rows[0] ?? { total: 0, current: 0, previous: 0 };
  const addCounts = (a: PeriodCount, b: PeriodCount): PeriodCount => ({
    total: a.total + b.total,
    current: a.current + b.current,
    previous: a.previous + b.previous,
  });

  // Projects ranked by reactions + comments + shares in the window
  type Engagement = { reactions: number; comments: number; shares: number };
  const engagement = new Map<string, Engagement>();
  const add = (
    rows: { projectId: string; n: number }[],
    field: keyof Engagement,
  ) => {
    for (const { projectId, n } of rows) {
      const entry = engagement.get(projectId) ?? {
        reactions: 0,
        comments: 0,
        shares: 0,
      };
      engagement.set(projectId, { ...entry, [field]: n });
    }
  };
  add(reactionsByProject, "reactions");
  add(commentsByProject, "comments");
  add(sharesByProject, "shares");
  const sum = (e: Engagement) => e.reactions + e.comments + e.shares;
  const topIds = [...engagement.entries()]
    .sort(([, a], [, b]) => sum(b) - sum(a))
    .slice(0, 5);
  const titles = topIds.length
    ? await db
        .select({ id: Projects.id, title: Projects.title })
        .from(Projects)
        .where(
          sql`${Projects.id} in (${sql.join(
            topIds.map(([id]) => sql`${id}`),
            sql`, `,
          )})`,
        )
    : [];
  const titleById = new Map(titles.map((p) => [p.id, p.title]));

  const ratingTotal = ratingRows.reduce((s, r) => s + r.rating * r.n, 0);
  const ratingCount = ratingRows.reduce((s, r) => s + r.n, 0);

  const statusCount = (status: ConcernStatus) =>
    statusRows.find((r) => r.status === status)?.n ?? 0;
  const feedbackCount = (status: FeedbackStatus) =>
    feedbackStatusRows.find((r) => r.status === status)?.n ?? 0;

  const activity: ActivityItem[] = [
    ...recentUsers.map((u) => ({
      id: `member-${u.id}`,
      kind: "member" as const,
      who: u.who,
      image: u.image,
      text: "joined the portfolio",
      at: u.at,
    })),
    ...recentReactions.map((r) => ({
      id: `reaction-${r.id}`,
      kind: "reaction" as const,
      who: r.who,
      image: r.image,
      text: activityVerb(
        { kind: "reaction", reaction: r.type as ReactionType },
        r.project,
      ),
      at: r.at,
    })),
    ...recentComments.map((c) => ({
      id: `comment-${c.id}`,
      kind: "comment" as const,
      who: c.who,
      image: c.image,
      text: activityVerb(
        { kind: c.isReply ? "reply" : "comment", reaction: null },
        c.project,
      ),
      at: c.at,
    })),
    ...recentShares.map((s) => ({
      id: `share-${s.id}`,
      kind: "share" as const,
      who: s.who,
      image: s.image,
      text: activityVerb({ kind: "share", reaction: null }, s.project),
      at: s.at,
    })),
    ...recentConcerns.map((c) => ({
      id: `message-${c.id}`,
      kind: "message" as const,
      who: c.who,
      image: c.image,
      text: `sent "${c.subject}"`,
      at: c.at,
    })),
    ...recentFeedback.map((f) => ({
      id: `feedback-${f.id}`,
      kind: "feedback" as const,
      who: f.who,
      image: f.image,
      text: `left ${f.rating}-star feedback`,
      at: f.at,
    })),
    ...recentVoice.map((v) => ({
      id: `voice-${v.id}`,
      kind: "voice" as const,
      who: v.who || "Guest",
      image: null,
      text: v.purpose
        ? `called the voice assistant about ${v.purpose.toLowerCase()}`
        : "called the voice assistant",
      at: v.at,
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, ACTIVITY_LIMIT);

  const voice = voiceCount[0];
  const messages = addCounts(one(concernsCount), one(voiceCount));

  return {
    range,
    generatedAt: new Date(),
    days: windowDays,
    totals: {
      members: one(usersCount),
      reactions: one(reactionsCount),
      comments: one(commentsCount),
      shares: one(sharesCount),
      messages,
      views: one(viewsCount),
      downloads: one(downloadsCount),
    },
    daily: {
      members: toSeries(usersDaily),
      reactions: toSeries(reactionsDaily),
      comments: toSeries(commentsDaily),
      shares: toSeries(sharesDaily),
      messages: sumSeries(toSeries(concernsDaily), toSeries(voiceDaily)),
      views: toSeries(viewsDaily),
      downloads: toSeries(downloadsDaily),
    },
    resumes: resumeRows,
    concernStatus: {
      new: statusCount("new"),
      in_progress: statusCount("in_progress"),
      resolved: statusCount("resolved"),
    },
    topics: topicRows
      .map(({ topic, n }) => ({ topic, count: n }))
      .sort((a, b) => b.count - a.count),
    voice: { total: voice?.total ?? 0, unreviewed: voice?.unreviewed ?? 0 },
    feedback: {
      byStatus: {
        pending: feedbackCount("pending"),
        approved: feedbackCount("approved"),
        rejected: feedbackCount("rejected"),
      },
      ratings: [5, 4, 3, 2, 1].map((rating) => ({
        rating,
        count: ratingRows.find((r) => r.rating === rating)?.n ?? 0,
      })),
      average: ratingCount ? ratingTotal / ratingCount : null,
    },
    topProjects: topIds.map(([id, e]) => ({
      id,
      title: titleById.get(id) ?? "Deleted project",
      ...e,
    })),
    activity,
  };
}

const ACTIVITY_LIMIT = 8;
/** At most this many of those are reactions. */
const ACTIVITY_REACTIONS = 3;

/** The last `days` dates in the owner's time zone, oldest first. */
function lastLocalDays(days: number) {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: ADMIN_TIME_ZONE });
  const [y, m, d] = fmt.format(new Date()).split("-").map(Number);
  // Walk back from local "today" at UTC noon (no DST edge can skip a day)
  const base = Date.UTC(y, m - 1, d, 12);
  return Array.from({ length: days }, (_, i) =>
    new Date(base - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10),
  );
}

/** Counts shown as badges in the admin sidebar. */
export async function getAdminBadges() {
  await assertOwner();
  const [[feedback], [messages], [calls]] = await db.batch([
    db
      .select({ n: count() })
      .from(Feedback)
      .where(eq(Feedback.status, "pending")),
    db.select({ n: count() }).from(Concerns).where(eq(Concerns.status, "new")),
    db
      .select({ n: count() })
      .from(ContactInquiries)
      .where(sql`coalesce(${ContactInquiries.isReviewed}, false) = false`),
  ]);
  return {
    "/admin/feedback": feedback?.n ?? 0,
    "/admin/inbox": (messages?.n ?? 0) + (calls?.n ?? 0),
  } as Record<string, number>;
}

const FEEDBACK_PAGE_SIZE = 20;

/**
 * One batch of a moderation tab of /admin/feedback. Pending is oldest first
 * (review in order); the others newest first. The first batch (no cursor)
 * also returns the count for every tab.
 */
export async function getFeedbackForReview(
  status: FeedbackStatus,
  cursor?: string,
) {
  await assertOwner();
  const pending = status === "pending";
  const sortTime = pending
    ? sql`${Feedback.updatedAt}`
    : sql`coalesce(${Feedback.reviewedAt}, ${Feedback.updatedAt})`;
  const dir = pending ? asc : desc;

  const [rows, counts] = await Promise.all([
    db
      .select({
        id: Feedback.id,
        rating: Feedback.rating,
        message: Feedback.message,
        headline: Feedback.headline,
        status: Feedback.status,
        createdAt: Feedback.createdAt,
        updatedAt: Feedback.updatedAt,
        reviewedAt: Feedback.reviewedAt,
        sortKey: cursorTime(sortTime),
        name: Users.name,
        image: Users.image,
      })
      .from(Feedback)
      .innerJoin(Users, eq(Users.id, Feedback.userId))
      .where(
        and(
          eq(Feedback.status, status),
          afterCursor(cursor, sortTime, Feedback.id, {
            dir: pending ? "asc" : "desc",
          }),
        ),
      )
      .orderBy(dir(sortTime), dir(Feedback.id))
      .limit(FEEDBACK_PAGE_SIZE + 1),
    cursor
      ? null
      : db
          .select({ status: Feedback.status, n: count() })
          .from(Feedback)
          .groupBy(Feedback.status)
          .then((rows) => {
            const countOf = (s: FeedbackStatus) =>
              rows.find((c) => c.status === s)?.n ?? 0;
            return {
              pending: countOf("pending"),
              approved: countOf("approved"),
              rejected: countOf("rejected"),
            } satisfies Record<FeedbackStatus, number>;
          }),
  ]);

  const page = toPage(
    rows,
    FEEDBACK_PAGE_SIZE,
    (row) => `${row.sortKey}|${row.id}`,
  );
  return {
    items: page.items.map(({ sortKey: _key, ...row }) => row),
    nextCursor: page.nextCursor,
    counts,
  };
}
export type ReviewFeedbackRow = Awaited<
  ReturnType<typeof getFeedbackForReview>
>["items"][number];
