import "server-only";
import { and, count, desc, eq, ilike, lte, or } from "drizzle-orm";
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
import { assertOwner } from "./guard";

/*
 * Owner-only reads for /admin/users. They return email addresses, so each one
 * checks the session first, and nothing here is cached.
 */

const PAGE_SIZE = 100;

/** `%` and `_` typed into the search box match themselves, not "anything". */
const contains = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

export async function getMembers({
  q,
  filter,
}: Pick<UsersParams, "q" | "filter">) {
  await assertOwner();
  await connection();

  const likes = db
    .select({ userId: Likes.userId, n: count().as("likes_n") })
    .from(Likes)
    .groupBy(Likes.userId)
    .as("likes_by_user");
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

  const [rows, [all], [out]] = await db.batch([
    db
      .select({
        id: Users.id,
        clerkId: Users.userId,
        name: Users.name,
        email: Users.email,
        image: Users.image,
        joinedAt: Users.createdAt,
        callsLeft: Users.remainingContactReq,
        likes: likes.n,
        comments: comments.n,
        messages: messages.n,
        calls: calls.n,
      })
      .from(Users)
      .leftJoin(likes, eq(likes.userId, Users.id))
      .leftJoin(comments, eq(comments.userId, Users.id))
      .leftJoin(messages, eq(messages.userId, Users.id))
      .leftJoin(calls, eq(calls.userId, Users.id))
      .where(and(search, filter === "out" ? outOfCalls : undefined))
      .orderBy(desc(Users.createdAt))
      .limit(PAGE_SIZE + 1),
    db.select({ n: count() }).from(Users).where(search),
    db.select({ n: count() }).from(Users).where(and(search, outOfCalls)),
  ]);

  return {
    members: rows.slice(0, PAGE_SIZE).map(({ clerkId, ...row }) => ({
      ...row,
      // Clerk ids stay on the server; the page only needs to know who is you
      isOwner: clerkId === env.OWNER_CLERK_USER_ID,
      likes: Number(row.likes ?? 0),
      comments: Number(row.comments ?? 0),
      messages: Number(row.messages ?? 0),
      calls: Number(row.calls ?? 0),
    })),
    counts: { all: all?.n ?? 0, out: out?.n ?? 0 },
    truncated: rows.length > PAGE_SIZE,
  };
}
export type Member = Awaited<ReturnType<typeof getMembers>>["members"][number];

/** The newest comments across every project, searchable by text or author. */
export async function getRecentComments(q: string) {
  await assertOwner();
  await connection();

  const search = q
    ? or(ilike(Comments.content, contains(q)), ilike(Users.name, contains(q)))
    : undefined;

  const [rows, [total]] = await db.batch([
    db
      .select({
        id: Comments.id,
        content: Comments.content,
        createdAt: Comments.createdAt,
        name: Users.name,
        image: Users.image,
        projectId: Projects.id,
        projectTitle: Projects.title,
      })
      .from(Comments)
      .innerJoin(Users, eq(Users.id, Comments.userId))
      .innerJoin(Projects, eq(Projects.id, Comments.projectId))
      .where(search)
      .orderBy(desc(Comments.createdAt))
      .limit(PAGE_SIZE),
    db
      .select({ n: count() })
      .from(Comments)
      .innerJoin(Users, eq(Users.id, Comments.userId))
      .where(search),
  ]);

  return { comments: rows, total: total?.n ?? 0 };
}
export type AdminComment = Awaited<
  ReturnType<typeof getRecentComments>
>["comments"][number];
