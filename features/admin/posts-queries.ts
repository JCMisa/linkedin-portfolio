import "server-only";
import { count, desc, eq, sql, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { connection } from "next/server";
import { db } from "@/db";
import { Comments, Likes, Projects, ProjectShares } from "@/db/schema";
import type { AdminRange, PostSort } from "./constants";
import { assertOwner } from "./guard";
import { countWhere, inCurrent, inPrevious } from "./sql";

/** One number for a post: this window, the window before, and all time. */
export type PostStat = { current: number; previous: number; total: number };

export type PostAnalyticsRow = {
  id: string;
  title: string;
  image: string | null;
  createdAt: Date;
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

  const rows = await db
    .select({
      id: Projects.id,
      title: Projects.title,
      image: Projects.image,
      createdAt: Projects.createdAt,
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
