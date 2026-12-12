import "server-only";
import {
  and,
  count,
  desc,
  eq,
  isNotNull,
  isNull,
  sql,
  type SQL,
} from "drizzle-orm";
import { afterCursor, cursorTime, toPage } from "@/lib/keyset";
import { unionAll, type PgColumn, type PgTable } from "drizzle-orm/pg-core";
import { connection } from "next/server";
import { db } from "@/db";
import {
  Comments,
  Likes,
  Projects,
  ProjectShares,
  ProjectViews,
  Users,
  type ProjectsType,
} from "@/db/schema";
import type { ReactionType, ShareChannel } from "@/features/projects/constants";
import type { AdminRange, PostSort } from "./constants";
import { assertOwner } from "./guard";
import {
  countWhere,
  dailyCounts,
  inCurrent,
  inPrevious,
  lastLocalDays,
  periodCounts,
  toSeries,
} from "./sql";

/** One number for a post: this window, the window before, and all time. */
export type PostStat = { current: number; previous: number; total: number };

export type PostAnalyticsRow = {
  id: string;
  title: string;
  image: string | null;
  createdAt: Date;
  impressions: PostStat;
  reactions: PostStat;
  /** Top-level comments. */
  comments: PostStat;
  replies: PostStat;
  shares: PostStat;
  /** Hidden comments and replies, all time. */
  hidden: number;
  /** The newest reaction, comment, reply or share (null if none ever). */
  lastActivity: Date | null;
  /** Reactions + comments + replies + shares in the window. */
  windowTotal: number;
  windowPrevious: number;
  allTime: number;
};

/**
 * One table's rows grouped by project: window counts, the all-time count,
 * the newest row and (for comments) how many are hidden. Aliases carry the
 * table's prefix so the four subqueries can be joined side by side.
 */
function perProject(
  alias: string,
  table: PgTable,
  projectId: PgColumn,
  at: PgColumn,
  days: number,
  { where, hidden }: { where?: SQL; hidden?: PgColumn } = {},
) {
  return db
    .select({
      projectId,
      current: countWhere(inCurrent(at, days)).as(`${alias}_current`),
      previous: countWhere(inPrevious(at, days)).as(`${alias}_previous`),
      total: count().as(`${alias}_total`),
      last: (sql`max(${at})`.mapWith(at) as SQL<Date | null>).as(
        `${alias}_last`,
      ),
      hidden: countWhere(hidden ? sql`${hidden} is not null` : sql`false`).as(
        `${alias}_hidden`,
      ),
    })
    .from(table)
    .where(where)
    .groupBy(projectId)
    .as(alias);
}

/** A left-joined group is null for a project with no rows in that table. */
const stat = (
  row: { current: number; previous: number; total: number } | null,
): PostStat => ({
  current: Number(row?.current ?? 0),
  previous: Number(row?.previous ?? 0),
  total: Number(row?.total ?? 0),
});

/**
 * Every project with its reactions, comments, replies and shares in the
 * last `range` days, the `range` days before, and all time, in a single
 * round trip. Counts include everyone (the owner's own activity too).
 */
export async function getPostsAnalytics(
  range: AdminRange,
  sort: PostSort,
): Promise<{ generatedAt: Date; posts: PostAnalyticsRow[] }> {
  await assertOwner();
  await connection(); // "today" is request time, never prerendered

  const r = perProject("r", Likes, Likes.projectId, Likes.createdAt, range);
  const c = perProject(
    "c",
    Comments,
    Comments.projectId,
    Comments.createdAt,
    range,
    { where: sql`${Comments.parentId} is null`, hidden: Comments.hiddenAt },
  );
  const p = perProject(
    "p",
    Comments,
    Comments.projectId,
    Comments.createdAt,
    range,
    { where: sql`${Comments.parentId} is not null`, hidden: Comments.hiddenAt },
  );
  const s = perProject(
    "s",
    ProjectShares,
    ProjectShares.projectId,
    ProjectShares.createdAt,
    range,
  );
  const v = perProject(
    "v",
    ProjectViews,
    ProjectViews.projectId,
    ProjectViews.createdAt,
    range,
  );

  const rows = await db
    .select({
      id: Projects.id,
      title: Projects.title,
      image: Projects.image,
      createdAt: Projects.createdAt,
      v: {
        current: v.current,
        previous: v.previous,
        total: v.total,
      },
      r: {
        current: r.current,
        previous: r.previous,
        total: r.total,
        last: r.last,
      },
      c: {
        current: c.current,
        previous: c.previous,
        total: c.total,
        last: c.last,
        hidden: c.hidden,
      },
      p: {
        current: p.current,
        previous: p.previous,
        total: p.total,
        last: p.last,
        hidden: p.hidden,
      },
      s: {
        current: s.current,
        previous: s.previous,
        total: s.total,
        last: s.last,
      },
    })
    .from(Projects)
    .leftJoin(r, eq(r.projectId, Projects.id))
    .leftJoin(c, eq(c.projectId, Projects.id))
    .leftJoin(p, eq(p.projectId, Projects.id))
    .leftJoin(s, eq(s.projectId, Projects.id))
    .leftJoin(v, eq(v.projectId, Projects.id))
    .orderBy(desc(Projects.createdAt));

  const posts = rows.map((row): PostAnalyticsRow => {
    const parts = [stat(row.r), stat(row.c), stat(row.p), stat(row.s)];
    const sum = (key: keyof PostStat) =>
      parts.reduce((n, part) => n + part[key], 0);
    const times = [row.r?.last, row.c?.last, row.p?.last, row.s?.last]
      .filter((at): at is Date => at instanceof Date)
      .map((at) => at.getTime());
    return {
      id: row.id,
      title: row.title,
      image: row.image,
      createdAt: row.createdAt,
      impressions: stat(row.v),
      reactions: parts[0],
      comments: parts[1],
      replies: parts[2],
      shares: parts[3],
      hidden: Number(row.c?.hidden ?? 0) + Number(row.p?.hidden ?? 0),
      lastActivity: times.length ? new Date(Math.max(...times)) : null,
      windowTotal: sum("current"),
      windowPrevious: sum("previous"),
      allTime: sum("total"),
    };
  });

  return { generatedAt: new Date(), posts: sortPosts(posts, sort) };
}

/** The value a sort order ranks by (bigger first). */
const SORT_KEY: Record<PostSort, (p: PostAnalyticsRow) => number> = {
  engagement: (p) => p.windowTotal,
  impressions: (p) => p.impressions.current,
  reactions: (p) => p.reactions.current,
  comments: (p) => p.comments.current,
  replies: (p) => p.replies.current,
  shares: (p) => p.shares.current,
  allTime: (p) => p.allTime,
  recent: (p) => p.lastActivity?.getTime() ?? 0,
};

/** Biggest first; ties go to the more recent activity, then the newer post. */
export function sortPosts(posts: PostAnalyticsRow[], sort: PostSort) {
  const key = SORT_KEY[sort];
  return [...posts].sort(
    (a, b) =>
      key(b) - key(a) ||
      SORT_KEY.recent(b) - SORT_KEY.recent(a) ||
      b.createdAt.getTime() - a.createdAt.getTime(),
  );
}

/* ------------------------------------------------------------------------ */
/* Hidden comments                                                           */
/* ------------------------------------------------------------------------ */

const HIDDEN_PAGE_SIZE = 30;

/** How many comments and replies you've hidden, across every post. */
export async function getHiddenCommentCount() {
  await assertOwner();
  const [row] = await db
    .select({ n: count() })
    .from(Comments)
    .where(isNotNull(Comments.hiddenAt));
  return row?.n ?? 0;
}

/**
 * One batch of hidden comments and replies, the most recently hidden first.
 * The first batch (no cursor) also returns how many there are in all. The
 * owner sees the text; everyone else is shown only that it was hidden.
 */
export async function getHiddenComments({
  cursor,
  limit = HIDDEN_PAGE_SIZE,
}: {
  cursor?: string;
  limit?: number;
}) {
  await assertOwner();
  await connection();

  const [rows, total] = await Promise.all([
    db
      .select({
        id: Comments.id,
        content: Comments.content,
        hasImage: sql<boolean>`${Comments.imageUrl} is not null`,
        hasGif: sql<boolean>`${Comments.gifUrl} is not null`,
        isReply: sql<boolean>`${Comments.parentId} is not null`,
        hiddenAt: Comments.hiddenAt,
        hiddenKey: cursorTime(Comments.hiddenAt),
        createdAt: Comments.createdAt,
        userId: Users.id,
        name: Users.name,
        image: Users.image,
        projectId: Projects.id,
        projectTitle: Projects.title,
      })
      .from(Comments)
      .innerJoin(Users, eq(Users.id, Comments.userId))
      .innerJoin(Projects, eq(Projects.id, Comments.projectId))
      .where(
        and(
          isNotNull(Comments.hiddenAt),
          afterCursor(cursor, Comments.hiddenAt, Comments.id),
        ),
      )
      .orderBy(desc(Comments.hiddenAt), desc(Comments.id))
      .limit(limit + 1),
    cursor ? null : getHiddenCommentCount(),
  ]);

  const page = toPage(rows, limit, (row) => `${row.hiddenKey}|${row.id}`);
  return {
    items: page.items.map(({ hiddenKey: _key, hiddenAt, ...row }) => ({
      ...row,
      // Filtered to hidden rows above, so never null
      hiddenAt: hiddenAt!,
    })),
    nextCursor: page.nextCursor,
    total,
  };
}
export type HiddenComment = Awaited<
  ReturnType<typeof getHiddenComments>
>["items"][number];

/* ------------------------------------------------------------------------ */
/* One post (/admin/posts/[id])                                              */
/* ------------------------------------------------------------------------ */

export type PostMetric =
  "impressions" | "reactions" | "comments" | "replies" | "shares";

/** Someone who engaged with the post in the window, and how. */
export type PostEngager = {
  id: number;
  name: string;
  image: string | null;
  /** Their reaction, when they reacted in the window. */
  reaction: ReactionType | null;
  comments: number;
  replies: number;
  shares: number;
  /** Everything they did in the window (a reaction counts once). */
  total: number;
};

export type PostAnalytics = {
  generatedAt: Date;
  project: ProjectsType;
  /** Local dates (YYYY-MM-DD) of the window, oldest first. */
  days: string[];
  totals: Record<PostMetric, PostStat>;
  daily: Record<PostMetric, number[]>;
  /** Every reaction type used on the post, most used in the window first. */
  reactionTypes: { type: ReactionType; current: number; total: number }[];
  /** Every channel shared to, most used in the window first. */
  channels: {
    channel: ShareChannel;
    current: number;
    total: number;
    /** Of the window's shares, how many by signed-in visitors. */
    signedIn: number;
  }[];
  /** The 10 people who did the most in the window. */
  engagers: PostEngager[];
};

const TOP_ENGAGERS = 10;

/**
 * Everything the post page shows, in a single round trip to Neon. Null when
 * the project doesn't exist.
 */
export async function getPostAnalytics(
  projectId: string,
  range: AdminRange,
): Promise<PostAnalytics | null> {
  await assertOwner();
  await connection(); // "today" is request time, never prerendered

  const days = range;
  const ofReactions = eq(Likes.projectId, projectId);
  const ofComments = and(
    eq(Comments.projectId, projectId),
    isNull(Comments.parentId),
  );
  const ofReplies = and(
    eq(Comments.projectId, projectId),
    isNotNull(Comments.parentId),
  );
  const ofShares = eq(ProjectShares.projectId, projectId);
  const ofViews = eq(ProjectViews.projectId, projectId);

  // Who did what in the window: one row per reaction, comment, reply and
  // signed-in share (anonymous shares have nobody to name)
  const events = unionAll(
    db
      .select({
        userId: sql<number>`${Likes.userId}`.as("user_id"),
        kind: sql<string>`'reaction'`.as("kind"),
        reaction: sql<string | null>`${Likes.type}`.as("reaction"),
        at: sql<Date>`${Likes.createdAt}`.as("at"),
      })
      .from(Likes)
      .where(and(ofReactions, inCurrent(Likes.createdAt, days))),
    db
      .select({
        userId: sql<number>`${Comments.userId}`.as("user_id"),
        kind: sql<string>`case when ${Comments.parentId} is null then 'comment' else 'reply' end`.as(
          "kind",
        ),
        reaction: sql<string | null>`null`.as("reaction"),
        at: sql<Date>`${Comments.createdAt}`.as("at"),
      })
      .from(Comments)
      .where(
        and(
          eq(Comments.projectId, projectId),
          inCurrent(Comments.createdAt, days),
        ),
      ),
    db
      .select({
        userId: sql<number>`${ProjectShares.userId}`.as("user_id"),
        kind: sql<string>`'share'`.as("kind"),
        reaction: sql<string | null>`null`.as("reaction"),
        at: sql<Date>`${ProjectShares.createdAt}`.as("at"),
      })
      .from(ProjectShares)
      .where(
        and(
          ofShares,
          isNotNull(ProjectShares.userId),
          inCurrent(ProjectShares.createdAt, days),
        ),
      ),
  ).as("events");

  const kindIs = (kind: string) => countWhere(sql`${events.kind} = ${kind}`);

  const [
    [project],
    viewsCount,
    reactionsCount,
    commentsCount,
    repliesCount,
    sharesCount,
    viewsDaily,
    reactionsDaily,
    commentsDaily,
    repliesDaily,
    sharesDaily,
    typeRows,
    channelRows,
    engagerRows,
  ] = await db.batch([
    db.select().from(Projects).where(eq(Projects.id, projectId)).limit(1),

    // Totals
    db
      .select(periodCounts(ProjectViews.createdAt, days))
      .from(ProjectViews)
      .where(ofViews),
    db
      .select(periodCounts(Likes.createdAt, days))
      .from(Likes)
      .where(ofReactions),
    db
      .select(periodCounts(Comments.createdAt, days))
      .from(Comments)
      .where(ofComments),
    db
      .select(periodCounts(Comments.createdAt, days))
      .from(Comments)
      .where(ofReplies),
    db
      .select(periodCounts(ProjectShares.createdAt, days))
      .from(ProjectShares)
      .where(ofShares),

    // Daily series
    db
      .select(dailyCounts(ProjectViews.createdAt))
      .from(ProjectViews)
      .where(and(ofViews, inCurrent(ProjectViews.createdAt, days)))
      .groupBy(sql`1`),
    db
      .select(dailyCounts(Likes.createdAt))
      .from(Likes)
      .where(and(ofReactions, inCurrent(Likes.createdAt, days)))
      .groupBy(sql`1`),
    db
      .select(dailyCounts(Comments.createdAt))
      .from(Comments)
      .where(and(ofComments, inCurrent(Comments.createdAt, days)))
      .groupBy(sql`1`),
    db
      .select(dailyCounts(Comments.createdAt))
      .from(Comments)
      .where(and(ofReplies, inCurrent(Comments.createdAt, days)))
      .groupBy(sql`1`),
    db
      .select(dailyCounts(ProjectShares.createdAt))
      .from(ProjectShares)
      .where(and(ofShares, inCurrent(ProjectShares.createdAt, days)))
      .groupBy(sql`1`),

    // Breakdowns
    db
      .select({
        type: Likes.type,
        current: countWhere(inCurrent(Likes.createdAt, days)),
        total: count(),
      })
      .from(Likes)
      .where(ofReactions)
      .groupBy(Likes.type),
    db
      .select({
        channel: ProjectShares.channel,
        current: countWhere(inCurrent(ProjectShares.createdAt, days)),
        total: count(),
        signedIn: countWhere(
          sql`${inCurrent(ProjectShares.createdAt, days)} and ${ProjectShares.userId} is not null`,
        ),
      })
      .from(ProjectShares)
      .where(ofShares)
      .groupBy(ProjectShares.channel),

    // Top engagers: most activity first, then the most recent
    db
      .select({
        id: Users.id,
        name: Users.name,
        image: Users.image,
        reaction: sql<ReactionType | null>`max(${events.reaction})`,
        comments: kindIs("comment"),
        replies: kindIs("reply"),
        shares: kindIs("share"),
        total: count(),
      })
      .from(events)
      .innerJoin(Users, eq(Users.id, events.userId))
      .groupBy(Users.id)
      .orderBy(desc(count()), desc(sql`max(${events.at})`), Users.name)
      .limit(TOP_ENGAGERS),
  ]);

  if (!project) return null;

  const windowDays = lastLocalDays(days);
  const one = (rows: PostStat[]): PostStat =>
    rows[0] ?? { current: 0, previous: 0, total: 0 };
  const byWindowThenTotal = <T extends { current: number; total: number }>(
    a: T,
    b: T,
  ) => b.current - a.current || b.total - a.total;

  return {
    generatedAt: new Date(),
    project,
    days: windowDays,
    totals: {
      impressions: one(viewsCount),
      reactions: one(reactionsCount),
      comments: one(commentsCount),
      replies: one(repliesCount),
      shares: one(sharesCount),
    },
    daily: {
      impressions: toSeries(windowDays, viewsDaily),
      reactions: toSeries(windowDays, reactionsDaily),
      comments: toSeries(windowDays, commentsDaily),
      replies: toSeries(windowDays, repliesDaily),
      shares: toSeries(windowDays, sharesDaily),
    },
    reactionTypes: [...typeRows].sort(byWindowThenTotal),
    channels: [...channelRows].sort(byWindowThenTotal),
    engagers: engagerRows.map((e) => ({
      ...e,
      reaction: e.reaction ?? null,
      total: Number(e.total),
    })),
  };
}
