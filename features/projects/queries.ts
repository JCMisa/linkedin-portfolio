import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  CommentMentions,
  CommentReactions,
  Comments,
  Likes,
  Projects,
  ProjectShares,
  Users,
} from "@/db/schema";
import { USERS_TAG } from "@/features/users/queries";
import { env } from "@/lib/env";
import {
  afterCursor as afterKeyset,
  cursorTime,
  splitCursor,
  toPage as toKeysetPage,
} from "@/lib/keyset";
import {
  DEFAULT_COMMENT_SORT,
  type CommentSort,
  type ReactionType,
} from "./constants";
import {
  buildProjectsDashboard,
  type ProjectsDashboardStats,
} from "./lib/dashboard";
import type { PostActivity } from "./lib/post";
import { TOP_REACTIONS, type ReactionCount } from "./lib/reactions";
import type { ProjectsQuery } from "./schemas";
import type {
  CommentParticipant,
  CommentViewer,
  OptimizedProject,
  ProjectComment,
  ProjectEngagement,
  ProjectGridItem,
  LinkedThread,
  ThreadComment,
} from "./types";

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

/** Uncached read of featured projects, newest first (safe to test directly). */
export async function queryFeaturedProjects(limit = 10) {
  return db
    .select()
    .from(Projects)
    .where(eq(Projects.featured, true))
    .orderBy(desc(Projects.createdAt), desc(Projects.id))
    .limit(limit);
}

/** Cached featured projects for the /profile Featured carousel. */
export async function getFeaturedProjects(limit = 10) {
  "use cache";
  cacheTag(PROJECTS_TAG);
  cacheLife("hours");
  return queryFeaturedProjects(limit);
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

/**
 * Uncached read for /projects dashboard KPIs and charts (tested directly
 * against rolled-back DB transactions). Counts visible comments only.
 */
export async function queryProjectsDashboardStats(): Promise<ProjectsDashboardStats> {
  const [projects, [reactions], [comments], [shares]] = await Promise.all([
    db
      .select({
        category: Projects.category,
        techStacks: Projects.techStacks,
        createdAt: Projects.createdAt,
      })
      .from(Projects)
      .orderBy(asc(Projects.createdAt)),
    db.select({ value: count() }).from(Likes),
    db
      .select({ value: count() })
      .from(Comments)
      .where(isNull(Comments.hiddenAt)),
    db.select({ value: count() }).from(ProjectShares),
  ]);

  return buildProjectsDashboard(projects, {
    reactions: reactions?.value ?? 0,
    comments: comments?.value ?? 0,
    shares: shares?.value ?? 0,
  });
}

/** Cached portfolio-wide stats for the /projects dashboard shell. */
export async function getProjectsDashboardStats(): Promise<ProjectsDashboardStats> {
  "use cache";
  cacheTag(PROJECTS_TAG, LIKES_TAG, COMMENTS_TAG, SHARES_TAG);
  cacheLife("hours");
  return queryProjectsDashboardStats();
}

/** People per batch in the reactions dialog. */
const LIKES_PAGE_SIZE = 20;
/** Top-level comments per batch under a post ("See more comments"). */
const COMMENTS_PAGE_SIZE = 10;
/** Replies per batch under a comment ("See previous replies"). */
const REPLIES_PAGE_SIZE = 10;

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

/**
 * A post's reactions and share count as one viewer sees them (the project
 * page; the feed gets the same numbers from getProjectsPage).
 */
export async function getProjectEngagement(
  projectId: string,
  viewerId: number | null,
): Promise<ProjectEngagement> {
  const [counts, [shares], mine] = await Promise.all([
    getReactionCounts(projectId),
    db
      .select({ n: count() })
      .from(ProjectShares)
      .where(eq(ProjectShares.projectId, projectId)),
    viewerId
      ? db
          .select({ type: Likes.type })
          .from(Likes)
          .where(
            and(eq(Likes.projectId, projectId), eq(Likes.userId, viewerId)),
          )
      : [],
  ]);
  return {
    myReaction: mine[0]?.type ?? null,
    total: counts.reduce((sum, r) => sum + r.count, 0),
    top: counts.slice(0, TOP_REACTIONS),
    sharesCount: shares?.n ?? 0,
  };
}

/** The same for signed-out visitors, cached and shared. */
export async function getPublicProjectEngagement(projectId: string) {
  "use cache";
  cacheTag(LIKES_TAG, SHARES_TAG);
  cacheLife("hours");
  return getProjectEngagement(projectId, null);
}

/**
 * What anyone may know about a post's engagement (the project page's card):
 * reactions by type, comments, replies and shares. Hidden comments and
 * replies aren't counted, as visitors can't read them.
 */
export async function getPostStats(projectId: string) {
  const visible = and(
    eq(Comments.projectId, projectId),
    isNull(Comments.hiddenAt),
  );
  const [reactionTypes, [comments], [replies], [shares]] = await Promise.all([
    getReactionCounts(projectId),
    db
      .select({ n: count() })
      .from(Comments)
      .where(and(visible, isNull(Comments.parentId))),
    db
      .select({ n: count() })
      .from(Comments)
      .where(and(visible, isNotNull(Comments.parentId))),
    db
      .select({ n: count() })
      .from(ProjectShares)
      .where(eq(ProjectShares.projectId, projectId)),
  ]);
  return {
    reactionTypes,
    reactions: reactionTypes.reduce((sum, r) => sum + r.count, 0),
    comments: comments?.n ?? 0,
    replies: replies?.n ?? 0,
    shares: shares?.n ?? 0,
  };
}

export type PostStatsSummary = Awaited<ReturnType<typeof getPostStats>>;

export async function getPublicPostStats(projectId: string) {
  "use cache";
  cacheTag(LIKES_TAG, COMMENTS_TAG, SHARES_TAG, projectTag(projectId));
  cacheLife("hours");
  return getPostStats(projectId);
}

/**
 * Other projects for the project page's rail, newest first, with the counts
 * anyone may see (hidden comments left out).
 */
export async function getOtherProjects(excludeId: string, limit: number) {
  // Nested so Drizzle keeps the "projects". prefix inside the subqueries
  const outerId = sql`${Projects.id}`;
  return db
    .select({
      id: Projects.id,
      title: Projects.title,
      image: Projects.image,
      reactionsCount: sql<number>`(
        select count(*)::int from ${Likes} where ${Likes.projectId} = ${outerId}
      )`,
      commentsCount: sql<number>`(
        select count(*)::int from ${Comments}
        where ${Comments.projectId} = ${outerId} and ${Comments.hiddenAt} is null
      )`,
    })
    .from(Projects)
    .where(ne(Projects.id, excludeId))
    .orderBy(desc(Projects.createdAt), desc(Projects.id))
    .limit(limit);
}

export type OtherProject = Awaited<ReturnType<typeof getOtherProjects>>[number];

export async function getMoreProjects(excludeId: string, limit: number) {
  "use cache";
  cacheTag(PROJECTS_TAG, LIKES_TAG, COMMENTS_TAG);
  cacheLife("hours");
  return getOtherProjects(excludeId, limit);
}

/**
 * A reaction table's numbers for the row `target` points at: the total, the
 * most used types and the viewer's own reaction, as correlated subqueries.
 */
function reactionStats(
  t: {
    table: PgTable;
    target: AnyPgColumn;
    type: AnyPgColumn;
    user: AnyPgColumn;
  },
  outerId: SQL | AnyPgColumn,
  viewerId: number | null | undefined,
) {
  return {
    reactionsCount: sql<number>`(
      select count(*)::int from ${t.table} where ${t.target} = ${outerId}
    )`,
    topReactions: sql<ReactionCount[]>`(
      select coalesce(json_agg(r order by r.count desc, r.type), '[]'::json)
      from (
        select ${t.type} as type, count(*)::int as count
        from ${t.table}
        where ${t.target} = ${outerId}
        group by ${t.type}
        order by count desc, type
        limit ${sql.raw(String(TOP_REACTIONS))}
      ) r
    )`,
    myReaction: viewerId
      ? sql<ReactionType | null>`(
          select ${t.type} from ${t.table}
          where ${t.target} = ${outerId} and ${t.user} = ${viewerId}
        )`
      : sql<ReactionType | null>`null`,
  };
}

/**
 * Whether the viewer may read a comment's text and attachments. Hidden
 * comments are readable only by the owner and the comment's author; for
 * everyone else the columns come back null, so the text never leaves the
 * database.
 */
function canRead(viewer: CommentViewer) {
  if (viewer?.isOwner) return sql`true`;
  if (viewer) {
    return sql`(${Comments.hiddenAt} is null or ${Comments.userId} = ${viewer.id})`;
  }
  return sql`${Comments.hiddenAt} is null`;
}

/** The columns of a comment row as the viewer may see it. */
function commentFields(viewer: CommentViewer) {
  const readable = canRead(viewer);
  return {
    id: Comments.id,
    parentId: Comments.parentId,
    content: sql<
      string | null
    >`case when ${readable} then ${Comments.content} end`,
    imageUrl: sql<
      string | null
    >`case when ${readable} then ${Comments.imageUrl} end`,
    gifUrl: sql<
      string | null
    >`case when ${readable} then ${Comments.gifUrl} end`,
    hidden: sql<boolean>`${Comments.hiddenAt} is not null`,
    editedAt: Comments.editedAt,
    createdAt: Comments.createdAt,
    at: cursorTime(Comments.createdAt),
    author: {
      id: Users.id,
      name: Users.name,
      image: Users.image,
      headline: Users.headline,
      isOwner: sql<boolean>`${Users.userId} = ${env.OWNER_CLERK_USER_ID}`,
      memberSince: Users.createdAt,
    },
    ...reactionStats(
      {
        table: CommentReactions,
        target: CommentReactions.commentId,
        type: CommentReactions.type,
        user: CommentReactions.userId,
      },
      Comments.id,
      viewer?.id,
    ),
    mentions: sql<string[]>`(
      case when ${readable} then (
        select coalesce(json_agg(u.${sql.identifier(Users.name.name)} order by cm.${sql.identifier(CommentMentions.createdAt.name)}, u.${sql.identifier(Users.id.name)}), '[]'::json)
        from ${CommentMentions} cm
        inner join ${Users} u on cm.${sql.identifier(CommentMentions.mentionedUserId.name)} = u.${sql.identifier(Users.id.name)}
        where cm.${sql.identifier(CommentMentions.commentId.name)} = ${Comments.id}
      ) else '[]'::json end
    )`,
  };
}

/** Engagement weights in seconds for deterministic "Most relevant" sorting. */
const REACTION_SCORE_SECONDS = 43_200;
const REPLY_SCORE_SECONDS = 86_400;

// Inner table aliased so "comments"."id" means the outer row. (Drizzle's
// alias() renders only the alias inside sql``, without the table.)
const commentReplyCountSql = sql<number>`(
  select count(*)::int from ${Comments} reply
  where reply.${sql.identifier(Comments.parentId.name)} = ${Comments.id}
)`;

const commentReactionCountSql = sql<number>`(
  select count(*)::int from ${CommentReactions}
  where ${CommentReactions.commentId} = ${Comments.id}
)`;

const commentRelevanceScoreSql = sql`
  floor(extract(epoch from ${Comments.createdAt}))::bigint
  + (${commentReactionCountSql})::bigint * ${sql.raw(String(REACTION_SCORE_SECONDS))}
  + (${commentReplyCountSql})::bigint * ${sql.raw(String(REPLY_SCORE_SECONDS))}
`;

function afterRelevantCursor(cursor: string | undefined): SQL | undefined {
  if (!cursor) return undefined;
  const firstSep = cursor.indexOf("|");
  if (firstSep === -1) return undefined;
  const score = cursor.slice(0, firstSep);
  const { at, key } = splitCursor(cursor.slice(firstSep + 1));
  if (!/^-?\d+$/.test(score) || !at || !key) return undefined;
  return sql`(${commentRelevanceScoreSql}, ${Comments.createdAt}, ${Comments.id}) < (${score}::bigint, ${at}::timestamp, ${key}::uuid)`;
}

type CommentRow = ProjectComment & { at: string; score?: string };
const cursorOf = (sort: CommentSort) => (row: CommentRow) =>
  sort === "relevant"
    ? `${row.score}|${row.at}|${row.id}`
    : `${row.at}|${row.id}`;
const withoutCursor = ({
  at: _at,
  score: _score,
  ...row
}: CommentRow): ProjectComment => ({
  ...row,
  reactionsCount: Number(row.reactionsCount),
  myReaction: row.myReaction ?? null,
  mentions: Array.isArray(row.mentions) ? row.mentions : [],
});

/** Top-level comments matching `where`, in `sort` order, with reply counts. */
function selectThreads(
  where: SQL | undefined,
  viewer: CommentViewer,
  limit: number,
  sort: CommentSort = DEFAULT_COMMENT_SORT,
) {
  const orderBy =
    sort === "relevant"
      ? [
          desc(commentRelevanceScoreSql),
          desc(Comments.createdAt),
          desc(Comments.id),
        ]
      : [desc(Comments.createdAt), desc(Comments.id)];

  return db
    .select({
      ...commentFields(viewer),
      replyCount: commentReplyCountSql,
      score: sql<string>`(${commentRelevanceScoreSql})::text`,
    })
    .from(Comments)
    .innerJoin(Users, eq(Comments.userId, Users.id))
    .where(and(isNull(Comments.parentId), where))
    .orderBy(...orderBy)
    .limit(limit);
}

/** Adds each thread's newest reply, in one more query. */
async function withLastReplies(
  rows: Awaited<ReturnType<typeof selectThreads>>,
  viewer: CommentViewer,
): Promise<ThreadComment[]> {
  const threadIds = rows.filter((c) => c.replyCount > 0).map((c) => c.id);
  const lastReplies = threadIds.length
    ? await db
        .selectDistinctOn([Comments.parentId], commentFields(viewer))
        .from(Comments)
        .innerJoin(Users, eq(Comments.userId, Users.id))
        .where(inArray(Comments.parentId, threadIds))
        .orderBy(Comments.parentId, desc(Comments.createdAt), desc(Comments.id))
    : [];
  const lastReplyOf = new Map(
    lastReplies.map((r) => [r.parentId, withoutCursor(r)]),
  );
  return rows.map(({ replyCount, ...row }) => ({
    ...withoutCursor(row),
    replyCount: Number(replyCount),
    lastReply: lastReplyOf.get(row.id) ?? null,
  }));
}

/**
 * One batch of a project's top-level comments in `sort` order. Each comment
 * carries its reply count and its newest reply (shown under it until the
 * thread is opened).
 */
export async function getProjectCommentsPage(
  projectId: string,
  cursor: string | undefined,
  viewer: CommentViewer,
  limit = COMMENTS_PAGE_SIZE,
  sort: CommentSort = DEFAULT_COMMENT_SORT,
): Promise<{ items: ThreadComment[]; nextCursor: string | null }> {
  const cursorFilter =
    sort === "relevant"
      ? afterRelevantCursor(cursor)
      : afterKeyset(cursor, Comments.createdAt, Comments.id);
  const rows = await selectThreads(
    and(eq(Comments.projectId, projectId), cursorFilter),
    viewer,
    limit + 1,
    sort,
  );
  const page = toKeysetPage(rows, limit, cursorOf(sort));
  return {
    items: await withLastReplies(page.items, viewer),
    nextCursor: page.nextCursor,
  };
}

/**
 * The thread a comment or reply belongs to, for links that point at it
 * ("?comment=<id>"). Null when that comment is gone.
 */
export async function getCommentThread(
  commentId: string,
  viewer: CommentViewer,
): Promise<LinkedThread | null> {
  const [target] = await db
    .select({ projectId: Comments.projectId, parentId: Comments.parentId })
    .from(Comments)
    .where(eq(Comments.id, commentId))
    .limit(1);
  if (!target) return null;
  const rows = await selectThreads(
    eq(Comments.id, target.parentId ?? commentId),
    viewer,
    1,
    "recent",
  );
  const [thread] = await withLastReplies(rows, viewer);
  return thread ? { projectId: target.projectId, thread } : null;
}

/**
 * One batch of a comment's replies, oldest first. With `through` (a linked
 * reply), the first batch reaches that reply and one batch beyond it.
 */
export async function getCommentRepliesPage(
  commentId: string,
  cursor: string | undefined,
  viewer: CommentViewer,
  limit = REPLIES_PAGE_SIZE,
  through?: string,
): Promise<{ items: ProjectComment[]; nextCursor: string | null }> {
  const size =
    through && !cursor
      ? limit + (await countRepliesThrough(commentId, through))
      : limit;
  const rows = await db
    .select(commentFields(viewer))
    .from(Comments)
    .innerJoin(Users, eq(Comments.userId, Users.id))
    .where(
      and(
        eq(Comments.parentId, commentId),
        afterKeyset(cursor, Comments.createdAt, Comments.id, { dir: "asc" }),
      ),
    )
    .orderBy(asc(Comments.createdAt), asc(Comments.id))
    .limit(size + 1);
  const page = toKeysetPage(rows, size, cursorOf("recent"));
  return { items: page.items.map(withoutCursor), nextCursor: page.nextCursor };
}

/** Replies up to and including `replyId`; 0 when it isn't there any more. */
async function countRepliesThrough(commentId: string, replyId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(Comments)
    .where(
      and(
        eq(Comments.parentId, commentId),
        sql`(${Comments.createdAt}, ${Comments.id}) <= (
          select t.${sql.identifier(Comments.createdAt.name)}, t.${sql.identifier(Comments.id.name)}
          from ${Comments} t where t.${sql.identifier(Comments.id.name)} = ${replyId}
        )`,
      ),
    );
  return row?.n ?? 0;
}

/**
 * How many comments and replies a project has, as the viewer sees it:
 * hidden ones count only for the owner.
 */
export async function getCommentTotal(
  projectId: string,
  viewer: CommentViewer,
) {
  const [row] = await db
    .select({ n: count() })
    .from(Comments)
    .where(
      and(
        eq(Comments.projectId, projectId),
        viewer?.isOwner ? undefined : isNull(Comments.hiddenAt),
      ),
    );
  return row?.n ?? 0;
}

/** The first batch and the total, for any viewer (uncached). */
export async function getProjectCommentsFirstPage(
  projectId: string,
  viewer: CommentViewer,
  sort: CommentSort = DEFAULT_COMMENT_SORT,
) {
  const [page, total] = await Promise.all([
    getProjectCommentsPage(projectId, undefined, viewer, undefined, sort),
    getCommentTotal(projectId, viewer),
  ]);
  return { ...page, total };
}

/**
 * The first batch and total as a signed-out visitor sees them, shared by
 * everyone and cached (the prerendered project page; signed-in visitors
 * fetch their own view on top).
 */
export async function getProjectComments(
  projectId: string,
  sort: CommentSort = DEFAULT_COMMENT_SORT,
) {
  "use cache";
  cacheTag(COMMENTS_TAG, USERS_TAG);
  cacheLife("hours");
  return getProjectCommentsFirstPage(projectId, null, sort);
}

/**
 * Uncached list of public participant profiles for `@mentions` autocomplete on
 * a project: signed-in commenters with visible comments on the project plus
 * the portfolio owner.
 */
export async function queryCommentParticipants(
  projectId: string,
): Promise<CommentParticipant[]> {
  const commenters = db
    .selectDistinct({ userId: Comments.userId })
    .from(Comments)
    .where(and(eq(Comments.projectId, projectId), isNull(Comments.hiddenAt)));

  const isSiteOwner = sql<boolean>`${Users.userId} = ${env.OWNER_CLERK_USER_ID}`;

  return db
    .select({
      id: Users.id,
      name: Users.name,
      image: Users.image,
      headline: Users.headline,
      isOwner: isSiteOwner,
    })
    .from(Users)
    .where(or(isSiteOwner, inArray(Users.id, commenters)))
    .orderBy(desc(isSiteOwner), asc(Users.name), asc(Users.id))
    .limit(100);
}

/** Cached project participants for `@mentions` autocomplete. */
export async function getCommentParticipants(
  projectId: string,
): Promise<CommentParticipant[]> {
  "use cache";
  cacheTag(COMMENTS_TAG, USERS_TAG);
  cacheLife("hours");
  return queryCommentParticipants(projectId);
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
 * One page of the /projects grid with public engagement counts (hidden
 * comments excluded). The first page (no cursor) also returns how many
 * projects match in total, for the "Showing N projects" line.
 */
export async function searchProjectsPage({
  q,
  category,
  cursor,
  limit,
}: ProjectsQuery): Promise<{
  items: ProjectGridItem[];
  nextCursor: string | null;
  total: number | null;
}> {
  const filters = searchConditions({ q, category });
  const where = and(...filters, afterCursor(cursor));
  // Nested so Drizzle keeps the "projects". prefix inside the subqueries
  const outerId = sql`${Projects.id}`;
  const [rows, total] = await Promise.all([
    db
      .select({
        ...getTableColumns(Projects),
        reactionsCount: sql<number>`(
          select count(*)::int from ${Likes} where ${Likes.projectId} = ${outerId}
        )`,
        commentsCount: sql<number>`(
          select count(*)::int from ${Comments}
          where ${Comments.projectId} = ${outerId} and ${Comments.hiddenAt} is null
        )`,
        sharesCount: sql<number>`(
          select count(*)::int from ${ProjectShares}
          where ${ProjectShares.projectId} = ${outerId}
        )`,
      })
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
  const page = toPage(rows, limit);
  return {
    ...page,
    items: page.items.map((row) => ({
      ...row,
      reactionsCount: Number(row.reactionsCount),
      commentsCount: Number(row.commentsCount),
      sharesCount: Number(row.sharesCount),
    })),
    total,
  };
}

export async function getFirstProjectsGridPage(limit = 6) {
  "use cache";
  cacheTag(PROJECTS_TAG, LIKES_TAG, COMMENTS_TAG, SHARES_TAG);
  cacheLife("hours");
  return searchProjectsPage({ limit });
}

/**
 * One page of the home feed with engagement data, in a single SQL query
 * (reactions, comments, shares, the viewer's reaction and the latest activity
 * via correlated subqueries scoped to the paged project rows).
 */
export async function getProjectsPage(
  { q, category, cursor, limit }: ProjectsQuery,
  viewer: CommentViewer,
): Promise<{ items: OptimizedProject[]; nextCursor: string | null }> {
  // The outer row's id. Nested so Drizzle keeps the "projects". prefix, which
  // it drops from top-level columns when a query has no joins.
  const outerId = sql`${Projects.id}`;

  // Comments and replies; hidden ones count only for the owner
  const commentsCount = sql<number>`(
    select count(*)::int from ${Comments}
    where ${Comments.projectId} = ${outerId}
    ${viewer?.isOwner ? sql`` : sql`and ${Comments.hiddenAt} is null`}
  )`;

  const { reactionsCount, topReactions, myReaction } = reactionStats(
    {
      table: Likes,
      target: Likes.projectId,
      type: Likes.type,
      user: Likes.userId,
    },
    outerId,
    viewer?.id,
  );

  const sharesCount = sql<number>`(
    select count(*)::int from ${ProjectShares}
    where ${ProjectShares.projectId} = ${outerId}
  )`;

  // The newest reaction, comment, reply or signed-in share by a visitor: the
  // owner's own aren't news, hidden comments don't show, and anonymous shares
  // have no user to join.
  const activity = sql<PostActivity | null>`(
    select json_build_object(
      'kind', e.kind, 'reaction', e.reaction,
      'name', ${Users.name}, 'image', ${Users.image}
    )
    from (
      select 'reaction' as kind, ${Likes.type} as reaction,
        ${Likes.userId} as user_id, ${Likes.createdAt} as at
      from ${Likes} where ${Likes.projectId} = ${outerId}
      union all
      select case when ${Comments.parentId} is null then 'comment' else 'reply' end,
        null, ${Comments.userId}, ${Comments.createdAt}
      from ${Comments}
      where ${Comments.projectId} = ${outerId} and ${Comments.hiddenAt} is null
      union all
      select 'share', null, ${ProjectShares.userId}, ${ProjectShares.createdAt}
      from ${ProjectShares} where ${ProjectShares.projectId} = ${outerId}
    ) e
    inner join ${Users} on ${Users.id} = e.user_id
    where ${Users.userId} <> ${env.OWNER_CLERK_USER_ID}
    order by e.at desc
    limit 1
  )`;

  const conditions = searchConditions({ q, category });

  const rows = await db
    .select({
      ...getTableColumns(Projects),
      reactionsCount,
      topReactions,
      myReaction,
      commentsCount,
      sharesCount,
      activity,
    })
    .from(Projects)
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
      activity: row.activity ?? null,
    })),
  };
}

/** Cached first feed page for signed-out visitors on `/`. */
export async function getPublicProjectsFirstPage(limit = 5) {
  "use cache";
  cacheTag(PROJECTS_TAG, LIKES_TAG, COMMENTS_TAG, SHARES_TAG, USERS_TAG);
  cacheLife("hours");
  return getProjectsPage({ limit }, null);
}
