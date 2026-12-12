import "server-only";
import { and, count, desc, eq, ilike, lte, or, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";
import {
  Comments,
  Concerns,
  ContactInquiries,
  Likes,
  Projects,
  Users,
} from "@/db/schema";
import { env } from "@/lib/env";
import type { UsersParams } from "./constants";
import { afterCursor, cursorTime, toPage } from "@/lib/keyset";
import { assertOwner } from "./guard";

/*
 * Owner-only reads for /admin/users. They return email addresses, so each one
 * checks the session first, and nothing here is cached. Both lists load in
 * batches: the page renders the first, /api/admin/* serves the rest.
 */

const MEMBERS_PAGE_SIZE = 50;
const COMMENTS_PAGE_SIZE = 30;

/** `%` and `_` typed into the search box match themselves, not "anything". */
const contains = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

/**
 * One batch of members, newest first. The first batch (no cursor) also
 * returns the counts for the filter chips.
 */
export async function getMembers({
  q,
  filter,
  cursor,
}: Pick<UsersParams, "q" | "filter"> & { cursor?: string }) {
  await assertOwner();
  await connection();

  const reactions = db
    .select({ userId: Likes.userId, n: count().as("reactions_n") })
    .from(Likes)
    .groupBy(Likes.userId)
    .as("reactions_by_user");
  const comments = db
    .select({ userId: Comments.userId, n: count().as("comments_n") })
    .from(Comments)
    .groupBy(Comments.userId)
    .as("comments_by_user");
  const messages = db
    .select({ userId: Concerns.userId, n: count().as("messages_n") })
    .from(Concerns)
    .groupBy(Concerns.userId)
    .as("messages_by_user");
  const calls = db
    .select({ userId: ContactInquiries.userId, n: count().as("calls_n") })
    .from(ContactInquiries)
    .groupBy(ContactInquiries.userId)
    .as("calls_by_user");

  const search = q
    ? or(ilike(Users.name, contains(q)), ilike(Users.email, contains(q)))
    : undefined;
  const outOfCalls = lte(Users.remainingContactReq, 0);

  const [rows, counts] = await Promise.all([
    db
      .select({
        id: Users.id,
        clerkId: Users.userId,
        name: Users.name,
        email: Users.email,
        image: Users.image,
        joinedAt: Users.createdAt,
        joinedKey: cursorTime(Users.createdAt),
        callsLeft: Users.remainingContactReq,
        reactions: reactions.n,
        comments: comments.n,
        messages: messages.n,
        calls: calls.n,
      })
      .from(Users)
      .leftJoin(reactions, eq(reactions.userId, Users.id))
      .leftJoin(comments, eq(comments.userId, Users.id))
      .leftJoin(messages, eq(messages.userId, Users.id))
      .leftJoin(calls, eq(calls.userId, Users.id))
      .where(
        and(
          search,
          filter === "out" ? outOfCalls : undefined,
          afterCursor(cursor, Users.createdAt, Users.id, { idType: "int" }),
        ),
      )
      .orderBy(desc(Users.createdAt), desc(Users.id))
      .limit(MEMBERS_PAGE_SIZE + 1),
    cursor
      ? null
      : db
          .batch([
            db.select({ n: count() }).from(Users).where(search),
            db
              .select({ n: count() })
              .from(Users)
              .where(and(search, outOfCalls)),
          ])
          .then(([[all], [out]]) => ({ all: all?.n ?? 0, out: out?.n ?? 0 })),
  ]);

  const page = toPage(
    rows,
    MEMBERS_PAGE_SIZE,
    (row) => `${row.joinedKey}|${row.id}`,
  );
  return {
    items: page.items.map(({ clerkId, joinedKey: _key, ...row }) => ({
      ...row,
      // Clerk ids stay on the server; the page only needs to know who is you
      isOwner: clerkId === env.OWNER_CLERK_USER_ID,
      reactions: Number(row.reactions ?? 0),
      comments: Number(row.comments ?? 0),
      messages: Number(row.messages ?? 0),
      calls: Number(row.calls ?? 0),
    })),
    nextCursor: page.nextCursor,
    counts,
  };
}
export type Member = Awaited<ReturnType<typeof getMembers>>["items"][number];

/**
 * One batch of the newest comments across every project, searchable by text
 * or author. The first batch also returns how many match in total.
 */
export async function getRecentComments({
  q,
  cursor,
}: {
  q: string;
  cursor?: string;
}) {
  await assertOwner();
  await connection();

  const search = q
    ? or(ilike(Comments.content, contains(q)), ilike(Users.name, contains(q)))
    : undefined;

  const [rows, total] = await Promise.all([
    db
      .select({
        id: Comments.id,
        content: Comments.content,
        hidden: sql<boolean>`${Comments.hiddenAt} is not null`,
        createdAt: Comments.createdAt,
        createdKey: cursorTime(Comments.createdAt),
        userId: Users.id,
        name: Users.name,
        image: Users.image,
        projectId: Projects.id,
        projectTitle: Projects.title,
      })
      .from(Comments)
      .innerJoin(Users, eq(Users.id, Comments.userId))
      .innerJoin(Projects, eq(Projects.id, Comments.projectId))
      .where(and(search, afterCursor(cursor, Comments.createdAt, Comments.id)))
      .orderBy(desc(Comments.createdAt), desc(Comments.id))
      .limit(COMMENTS_PAGE_SIZE + 1),
    cursor
      ? null
      : db
          .select({ n: count() })
          .from(Comments)
          .innerJoin(Users, eq(Users.id, Comments.userId))
          .where(search)
          .then(([row]) => row?.n ?? 0),
  ]);

  const page = toPage(
    rows,
    COMMENTS_PAGE_SIZE,
    (row) => `${row.createdKey}|${row.id}`,
  );
  return {
    items: page.items.map(({ createdKey: _key, ...row }) => row),
    nextCursor: page.nextCursor,
    total,
  };
}
export type AdminComment = Awaited<
  ReturnType<typeof getRecentComments>
>["items"][number];
