import "server-only";
import { and, desc, eq, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";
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
  Users,
} from "@/db/schema";
import { env } from "@/lib/env";
import { cursorTime, splitCursor, toPage } from "@/lib/keyset";
import { ACTIVITY_KINDS, type ActivityKind } from "./constants";
import { assertOwner } from "./guard";

/*
 * The activity feed: everything visitors did (sign-ups, reactions, comments
 * and replies, shares, messages, voice calls, feedback), read straight from
 * those rows, so deleting one removes its entry too. The owner's own
 * account is left out. One query: a `union all` of the sources the filter
 * needs, newest first, continued from a single cursor.
 *
 * Order and cursor: (time, kind, id), the last two as plain bytes
 * (collate "C"), so rows sharing a timestamp are neither skipped nor
 * repeated. Cursor: "<time>|<kind>|<id>" of the last row shown.
 */

export const ACTIVITY_PAGE_SIZE = 30;

export type ActivityEvent = {
  kind: ActivityKind;
  /** The source row's id (a user's is a number, as text). */
  id: string;
  /** Null for an anonymous share or legacy voice call. */
  userId: number | null;
  at: Date;
  /** Null for an anonymous share. */
  who: string | null;
  image: string | null;
  projectId: string | null;
  project: string | null;
  /**
   * Per kind: reaction type, comment excerpt, message subject, call
   * purpose, feedback rating ("1"–"5"). Null otherwise.
   */
  detail: string | null;
  /** A comment or reply the owner hid. */
  hidden: boolean;
};

export type ActivityPage = {
  items: ActivityEvent[];
  nextCursor: string | null;
};

/** One batch for the owner (/admin/activity, later the bell). */
export async function getActivityPage(
  options: {
    cursor?: string;
    kinds?: readonly ActivityKind[];
    limit?: number;
  } = {},
): Promise<ActivityPage> {
  await assertOwner();
  await connection();
  return readActivityPage({
    ...options,
    ownerClerkId: env.OWNER_CLERK_USER_ID,
  });
}

/** Comment excerpts stay short: the row links to the full comment. */
const EXCERPT = 140;

/**
 * The query itself, without the owner check (database tests call it with
 * their own owner). Never expose it to anything but `getActivityPage`.
 */
export async function readActivityPage({
  cursor,
  kinds = ACTIVITY_KINDS,
  limit = ACTIVITY_PAGE_SIZE,
  ownerClerkId,
}: {
  cursor?: string;
  kinds?: readonly ActivityKind[];
  limit?: number;
  ownerClerkId: string;
}): Promise<ActivityPage> {
  const wants = (kind: ActivityKind) => kinds.includes(kind);
  // Null-safe: anonymous shares and old calls have no account at all
  const notOwner = sql`${Users.userId} is distinct from ${ownerClerkId}`;

  // Every source selects the same columns, in the same order and types
  const columns = (c: {
    ts: unknown;
    kind: SQL;
    id: unknown;
    userId: unknown;
    who: unknown;
    image: unknown;
    projectId?: unknown;
    project?: unknown;
    detail?: unknown;
    hidden?: SQL;
  }) => ({
    ts: sql<string>`${c.ts}`.as("ts"),
    kind: sql<ActivityKind>`${c.kind}`.as("kind"),
    id: sql<string>`${c.id}::text`.as("id"),
    userId: sql<number | null>`${c.userId}::int`.as("user_id"),
    who: sql<string | null>`${c.who}`.as("who"),
    image: sql<string | null>`${c.image}`.as("image"),
    projectId: sql<string | null>`${c.projectId ?? sql`null`}::uuid`.as(
      "project_id",
    ),
    project: sql<string | null>`${c.project ?? sql`null`}::text`.as("project"),
    detail: sql<string | null>`${c.detail ?? sql`null`}::text`.as("detail"),
    hidden: sql<boolean>`${c.hidden ?? sql`false`}`.as("hidden"),
  });

  const members = db
    .select(
      columns({
        ts: Users.createdAt,
        kind: sql`'member'`,
        id: Users.id,
        userId: Users.id,
        who: Users.name,
        image: Users.image,
      }),
    )
    .from(Users)
    .where(notOwner);

  // Every source selects the same columns; drizzle's types differ only in
  // which tables each one joins, which unionAll would reject. A builder
  // runs nothing until awaited, so an unused one costs nothing.
  type Source = typeof members;
  const sources: Source[] = [];
  const add = (query: object) => sources.push(query as Source);

  if (wants("member")) sources.push(members);

  if (wants("reaction")) {
    add(
      db
        .select(
          columns({
            // The first reaction: changing its type only moves updated_at
            ts: Likes.createdAt,
            kind: sql`'reaction'`,
            id: Likes.id,
            userId: Users.id,
            who: Users.name,
            image: Users.image,
            projectId: Projects.id,
            project: Projects.title,
            detail: Likes.type,
          }),
        )
        .from(Likes)
        .innerJoin(Users, eq(Users.id, Likes.userId))
        .innerJoin(Projects, eq(Projects.id, Likes.projectId))
        .where(notOwner),
    );
  }

  if (wants("comment") || wants("reply")) {
    const onlyOne = wants("comment")
      ? wants("reply")
        ? undefined
        : isNull(Comments.parentId)
      : isNotNull(Comments.parentId);
    add(
      db
        .select(
          columns({
            ts: Comments.createdAt,
            kind: sql`case when ${Comments.parentId} is null then 'comment' else 'reply' end`,
            id: Comments.id,
            userId: Users.id,
            who: Users.name,
            image: Users.image,
            projectId: Projects.id,
            project: Projects.title,
            // '' when the comment is only an image or a GIF
            detail: sql`nullif(left(${Comments.content}, ${EXCERPT}), '')`,
            hidden: sql`${Comments.hiddenAt} is not null`,
          }),
        )
        .from(Comments)
        .innerJoin(Users, eq(Users.id, Comments.userId))
        .innerJoin(Projects, eq(Projects.id, Comments.projectId))
        .where(and(notOwner, onlyOne)),
    );
  }

  if (wants("share")) {
    add(
      db
        .select(
          columns({
            ts: ProjectShares.createdAt,
            kind: sql`'share'`,
            id: ProjectShares.id,
            userId: Users.id,
            who: Users.name,
            image: Users.image,
            projectId: Projects.id,
            project: Projects.title,
          }),
        )
        .from(ProjectShares)
        .leftJoin(Users, eq(Users.id, ProjectShares.userId))
        .innerJoin(Projects, eq(Projects.id, ProjectShares.projectId))
        .where(notOwner),
    );
  }

  if (wants("message")) {
    add(
      db
        .select(
          columns({
            ts: Concerns.createdAt,
            kind: sql`'message'`,
            id: Concerns.id,
            userId: Users.id,
            who: Concerns.name,
            image: Users.image,
            detail: Concerns.subject,
          }),
        )
        .from(Concerns)
        .innerJoin(Users, eq(Users.id, Concerns.userId))
        .where(notOwner),
    );
  }

  if (wants("voice")) {
    add(
      db
        .select(
          columns({
            ts: ContactInquiries.createdAt,
            kind: sql`'voice'`,
            id: ContactInquiries.id,
            userId: Users.id,
            who: sql`coalesce(nullif(trim(${ContactInquiries.visitorName}), ''), 'Guest')`,
            image: Users.image,
            detail: ContactInquiries.purpose,
          }),
        )
        .from(ContactInquiries)
        .leftJoin(Users, eq(Users.id, ContactInquiries.userId))
        .where(notOwner),
    );
  }

  if (wants("feedback")) {
    add(
      db
        .select(
          columns({
            // An edit sends feedback back to review, so it counts as new
            ts: Feedback.updatedAt,
            kind: sql`'feedback'`,
            id: Feedback.id,
            userId: Users.id,
            who: Users.name,
            image: Users.image,
            detail: Feedback.rating,
          }),
        )
        .from(Feedback)
        .innerJoin(Users, eq(Users.id, Feedback.userId))
        .where(notOwner),
    );
  }

  const [first, second, ...rest] = sources;
  if (!first) return { items: [], nextCursor: null };
  const events = (second ? unionAll(first, second, ...rest) : first).as(
    "events",
  );

  const kindOrder = sql`${events.kind} collate "C"`;
  const idOrder = sql`${events.id} collate "C"`;
  let after: SQL | undefined;
  if (cursor) {
    const { at, key } = splitCursor(cursor);
    const [lastKind, lastId] = key.split("|");
    after = sql`(${events.ts}, ${kindOrder}, ${idOrder}) < (${at}::timestamp, ${lastKind}::text, ${lastId}::text)`;
  }

  const rows = await db
    .select({
      sortKey: cursorTime(events.ts),
      kind: events.kind,
      id: events.id,
      userId: events.userId,
      who: events.who,
      image: events.image,
      projectId: events.projectId,
      project: events.project,
      detail: events.detail,
      hidden: events.hidden,
    })
    .from(events)
    .where(after)
    .orderBy(desc(events.ts), desc(kindOrder), desc(idOrder))
    .limit(limit + 1);

  const page = toPage(rows, limit, (r) => `${r.sortKey}|${r.kind}|${r.id}`);
  return {
    items: page.items.map(({ sortKey, ...row }) => ({
      ...row,
      // Stored as UTC wall time; milliseconds are enough for display
      at: new Date(`${sortKey.slice(0, 23)}Z`),
    })),
    nextCursor: page.nextCursor,
  };
}
