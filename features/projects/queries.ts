import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  and,
  count,
  desc,
  eq,
  getTableColumns,
  ilike,
  lt,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import { Comments, Likes, Projects, ProjectShares, Users } from "@/db/schema";
import { USERS_TAG } from "@/features/users/queries";
import {
  afterCursor as afterKeyset,
  cursorTime,
  toPage as toKeysetPage,
} from "@/lib/keyset";
import type { ReactionType } from "./constants";
import { TOP_REACTIONS, type ReactionCount } from "./lib/reactions";
import type { ProjectsQuery } from "./schemas";
import type { OptimizedProject } from "./types";

/**
 * Cache tags for the "use cache" reads below. Mutations expire them with
 * updateTag() (server actions) or revalidateTag(tag, "max") (route handlers);
 * every prerendered page that used a tagged read is refreshed with it.
 */
export const PROJECTS_TAG = "projects";
export const projectTag = (projectId: string) => `project:${projectId}`;
export const LIKES_TAG = "likes";
export const COMMENTS_TAG = "comments";
export const SHARES_TAG = "shares";

export async function getLatestProjects(limit: number) {
  "use cache";
  cacheTag(PROJECTS_TAG);
  cacheLife("hours");
  return db
    .select()
    .from(Projects)
    .orderBy(desc(Projects.createdAt))
    .limit(limit);
}

/** Shared by generateMetadata and the page (one query per project). */
export async function getProjectById(projectId: string) {
  "use cache";
  cacheTag(PROJECTS_TAG, projectTag(projectId));
  cacheLife("hours");
  const [project] = await db
    .select()
    .from(Projects)
    .where(eq(Projects.id, projectId))
    .limit(1);
  return project ?? null;
}

/** Lightweight id list for the sitemap and generateStaticParams. */
export async function getProjectSitemapEntries() {
  "use cache";
  cacheTag(PROJECTS_TAG);
  cacheLife("hours");
  return db
    .select({ id: Projects.id, updatedAt: Projects.updatedAt })
    .from(Projects)
    .orderBy(desc(Projects.createdAt));
}

export async function getLikeCount() {
  "use cache";
  cacheTag(LIKES_TAG);
  cacheLife("hours");
  const [row] = await db.select({ value: count() }).from(Likes);
  return row?.value ?? 0;
}

export async function getCommentCount() {
  "use cache";
  cacheTag(COMMENTS_TAG);
  cacheLife("hours");
  const [row] = await db.select({ value: count() }).from(Comments);
  return row?.value ?? 0;
}

/** People per batch in the reactions dialog. */
const LIKES_PAGE_SIZE = 20;
/** Comments per batch under a post ("Load more comments" adds the next). */
const COMMENTS_PAGE_SIZE = 10;

/** A project's reaction counts per type, most used first. */
export async function getReactionCounts(
  projectId: string,
): Promise<ReactionCount[]> {
  return db
    .select({ type: Likes.type, count: count() })
    .from(Likes)
    .where(eq(Likes.projectId, projectId))
    .groupBy(Likes.type)
    .orderBy(desc(count()), Likes.type);
}

/**
 * One batch of the people who reacted to a project, newest first, optionally
 * only one reaction type. The first batch also carries the counts per type
 * (the dialog's tabs).
 */
export async function getProjectLikesPage(
  projectId: string,
  cursor?: string,
  {
    type,
    limit = LIKES_PAGE_SIZE,
  }: { type?: ReactionType; limit?: number } = {},
) {
  const [rows, counts] = await Promise.all([
    db
      .select({
        likeId: Likes.id,
        type: Likes.type,
        at: cursorTime(Likes.createdAt),
        userId: Users.id,
        userName: Users.name,
        userImage: Users.image,
        userRole: Users.role,
      })
      .from(Likes)
      .leftJoin(Users, eq(Likes.userId, Users.id))
      .where(
        and(
          eq(Likes.projectId, projectId),
          type ? eq(Likes.type, type) : undefined,
          afterKeyset(cursor, Likes.createdAt, Likes.id),
        ),
      )
      .orderBy(desc(Likes.createdAt), desc(Likes.id))
      .limit(limit + 1),
    cursor ? undefined : getReactionCounts(projectId),
  ]);
  const page = toKeysetPage(rows, limit, (row) => `${row.at}|${row.likeId}`);
  return {
    items: page.items.map(({ at: _at, ...row }) => row),
    nextCursor: page.nextCursor,
    counts,
  };
}

/**
 * The project page's reactions card: the newest people and the total
 * (refreshed when reactions or users change). The dialog pages through the
 * rest.
 */
export async function getProjectLikesPreview(projectId: string) {
  "use cache";
  cacheTag(LIKES_TAG, USERS_TAG);
  cacheLife("hours");
  const page = await getProjectLikesPage(projectId, undefined, { limit: 5 });
  const total = (page.counts ?? []).reduce((sum, r) => sum + r.count, 0);
  return { top: page.items, total };
}

/** One batch of a project's comments with their authors, newest first. */
export async function getProjectCommentsPage(
  projectId: string,
  cursor?: string,
) {
  const rows = await db
    .select({
      id: Comments.id,
      content: Comments.content,
      createdAt: Comments.createdAt,
      at: cursorTime(Comments.createdAt),
      user: {
        id: Users.id,
        name: Users.name,
        image: Users.image,
        role: Users.role,
      },
    })
    .from(Comments)
    .leftJoin(Users, eq(Comments.userId, Users.id))
    .where(
      and(
        eq(Comments.projectId, projectId),
        afterKeyset(cursor, Comments.createdAt, Comments.id),
      ),
    )
    .orderBy(desc(Comments.createdAt), desc(Comments.id))
    .limit(COMMENTS_PAGE_SIZE + 1);
  const page = toKeysetPage(
    rows,
    COMMENTS_PAGE_SIZE,
    (row) => `${row.at}|${row.id}`,
  );
  return {
    items: page.items.map(({ at: _at, ...comment }) => comment),
    nextCursor: page.nextCursor,
  };
}

/**
 * The first batch of a project's comments plus the total (refreshed when
 * comments or users change). Later batches come from getProjectCommentsPage.
 */
export async function getProjectComments(projectId: string) {
  "use cache";
  cacheTag(COMMENTS_TAG, USERS_TAG);
  cacheLife("hours");
  const [page, [total]] = await Promise.all([
    getProjectCommentsPage(projectId),
    db
      .select({ n: count() })
      .from(Comments)
      .where(eq(Comments.projectId, projectId)),
  ]);
  return { ...page, total: total?.n ?? 0 };
}

/** Typed % and _ are literal characters, not LIKE wildcards. */
const escapeLike = (text: string) => text.replace(/[\\%_]/g, "\\$&");

/** Up to 6 words; each must appear in the title, description or tech stack. */
const MAX_SEARCH_WORDS = 6;

function searchConditions({
  q,
  category,
}: Pick<ProjectsQuery, "q" | "category">) {
  const conditions: SQL[] = [];
  const words = (q ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_SEARCH_WORDS);
  for (const word of words) {
    const like = `%${escapeLike(word)}%`;
    conditions.push(
      or(
        ilike(Projects.title, like),
        ilike(Projects.description, like),
        // "react" matches a project tagged "React Vite"
        sql`array_to_string(${Projects.techStacks}, ' ') ilike ${like}`,
      )!,
    );
  }
  if (category) conditions.push(eq(Projects.category, category));
  return conditions;
}

/** Cursor = "<createdAt ISO>|<id>" of the last project on the previous page. */
function afterCursor(cursor: string | undefined): SQL | undefined {
  if (!cursor) return undefined;
  const [ts, id] = cursor.split("|");
  const at = new Date(ts);
  if (Number.isNaN(at.getTime()) || !id) return undefined;
  return or(
    lt(Projects.createdAt, at),
    and(eq(Projects.createdAt, at), lt(Projects.id, id)),
  );
}

/** Fetch `limit + 1` rows; the extra one only tells whether more exist. */
function toPage<T extends { createdAt: Date; id: string }>(
  rows: T[],
  limit: number,
) {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return {
    items,
    nextCursor:
      rows.length > limit && last
        ? `${last.createdAt.toISOString()}|${last.id}`
        : null,
  };
}

/**
 * One page of the /projects grid. The first page (no cursor) also returns
 * how many projects match in total, for the "Showing N projects" line.
 */
export async function searchProjectsPage({
  q,
  category,
  cursor,
  limit,
}: ProjectsQuery) {
  const filters = searchConditions({ q, category });
  const where = and(...filters, afterCursor(cursor));
  const [rows, total] = await Promise.all([
    db
      .select()
      .from(Projects)
      .where(where)
      .orderBy(desc(Projects.createdAt), desc(Projects.id))
      .limit(limit + 1),
    cursor
      ? null
      : db
          .select({ value: count() })
          .from(Projects)
          .where(and(...filters))
          .then(([row]) => row?.value ?? 0),
  ]);
  return { ...toPage(rows, limit), total };
}

/**
 * One page of the home feed with engagement data, in a single SQL query
 * (comment counts via a grouped subquery; reactions, shares, the viewer's
 * reaction and the latest commenter via correlated subqueries).
 */
export async function getProjectsPage(
  { q, category, cursor, limit }: ProjectsQuery,
  viewerId: number | null,
): Promise<{ items: OptimizedProject[]; nextCursor: string | null }> {
  const commentsSub = db
    .select({
      projectId: Comments.projectId,
      n: count(Comments.id).as("c_count"),
    })
    .from(Comments)
    .groupBy(Comments.projectId)
    .as("comments_sub");

  // The outer row's id. Nested so Drizzle keeps the "projects". prefix, which
  // it drops from top-level columns when a query has no joins.
  const outerId = sql`${Projects.id}`;

  const reactionsCount = sql<number>`(
    select count(*)::int from ${Likes} where ${Likes.projectId} = ${outerId}
  )`;

  const topReactions = sql<ReactionCount[]>`(
    select coalesce(json_agg(t order by t.count desc, t.type), '[]'::json)
    from (
      select ${Likes.type} as type, count(*)::int as count
      from ${Likes}
      where ${Likes.projectId} = ${outerId}
      group by ${Likes.type}
      order by count desc, type
      limit ${sql.raw(String(TOP_REACTIONS))}
    ) t
  )`;

  const myReaction = viewerId
    ? sql<ReactionType | null>`(
        select ${Likes.type} from ${Likes}
        where ${Likes.projectId} = ${outerId} and ${Likes.userId} = ${viewerId}
      )`
    : sql<null>`null`;

  const sharesCount = sql<number>`(
    select count(*)::int from ${ProjectShares}
    where ${ProjectShares.projectId} = ${outerId}
  )`;

  const latestCommenter = sql<{ name: string; image: string | null } | null>`(
    select json_build_object('name', ${Users.name}, 'image', ${Users.image})
    from ${Comments} inner join ${Users} on ${Comments.userId} = ${Users.id}
    where ${Comments.projectId} = ${Projects.id}
    order by ${Comments.createdAt} desc
    limit 1
  )`;

  const conditions = searchConditions({ q, category });

  const rows = await db
    .select({
      ...getTableColumns(Projects),
      reactionsCount,
      topReactions,
      myReaction,
      commentsCount: commentsSub.n,
      sharesCount,
      latestCommenter,
    })
    .from(Projects)
    .leftJoin(commentsSub, eq(Projects.id, commentsSub.projectId))
    .where(and(...conditions, afterCursor(cursor)))
    .orderBy(desc(Projects.createdAt), desc(Projects.id))
    .limit(limit + 1);

  const page = toPage(rows, limit);
  return {
    ...page,
    items: page.items.map((row) => ({
      ...row,
      reactionsCount: Number(row.reactionsCount),
      myReaction: row.myReaction ?? null,
      commentsCount: Number(row.commentsCount ?? 0),
      sharesCount: Number(row.sharesCount),
      latestCommenter: row.latestCommenter ?? null,
    })),
  };
}
