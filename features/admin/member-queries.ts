import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";
import {
  Comments,
  Concerns,
  ContactInquiries,
  Likes,
  Projects,
  ProjectShares,
  Users,
} from "@/db/schema";
import { env } from "@/lib/env";
import { afterCursor, cursorTime, toPage } from "@/lib/keyset";
import { assertOwner } from "./guard";

/*
 * Owner-only reads for /admin/users/[id]. They return the member's email
 * address and activity, so every entrypoint guards with assertOwner() and
 * nothing is cached. Comments, reactions and shares load in 30-item cursor
 * batches; /api/admin/member-activity serves subsequent batches.
 */

export const MEMBER_ACTIVITY_PAGE_SIZE = 30;

type MemberActivityArgs = {
  userId: number;
  cursor?: string;
  limit?: number;
};

function toActivityPage<T extends { id: string; createdKey: string }>(
  rows: T[],
  limit: number,
) {
  const page = toPage(rows, limit, (row) => `${row.createdKey}|${row.id}`);
  return {
    items: page.items.map(({ createdKey: _key, ...row }) => row),
    nextCursor: page.nextCursor,
  };
}

/**
 * Identity and all-time engagement totals for one member, or `null` when
 * missing. Inner helper without the owner check (for rollback-safe DB tests).
 */
export async function readMemberProfile(userId: number, ownerClerkId: string) {
  const outerId = sql`${Users.id}`;
  const [row] = await db
    .select({
      id: Users.id,
      clerkId: Users.userId,
      name: Users.name,
      email: Users.email,
      image: Users.image,
      joinedAt: Users.createdAt,
      callsLeft: Users.remainingContactReq,
      comments: sql<number>`(
        select count(*)::int from ${Comments} where ${Comments.userId} = ${outerId}
      )`,
      hiddenComments: sql<number>`(
        select count(*)::int from ${Comments}
        where ${Comments.userId} = ${outerId} and ${Comments.hiddenAt} is not null
      )`,
      reactions: sql<number>`(
        select count(*)::int from ${Likes} where ${Likes.userId} = ${outerId}
      )`,
      shares: sql<number>`(
        select count(*)::int from ${ProjectShares} where ${ProjectShares.userId} = ${outerId}
      )`,
      messages: sql<number>`(
        select count(*)::int from ${Concerns} where ${Concerns.userId} = ${outerId}
      )`,
      calls: sql<number>`(
        select count(*)::int from ${ContactInquiries} where ${ContactInquiries.userId} = ${outerId}
      )`,
    })
    .from(Users)
    .where(eq(Users.id, userId))
    .limit(1);

  if (!row) return null;
  const { clerkId, ...profile } = row;
  return {
    ...profile,
    // Clerk ids stay on the server; the page only needs to know who is you
    isOwner: clerkId === ownerClerkId,
  };
}

/** Identity and totals for one member (`/admin/users/[id]`), or `null`. */
export async function getMemberProfile(userId: number) {
  await assertOwner();
  await connection();
  return readMemberProfile(userId, env.OWNER_CLERK_USER_ID);
}
export type MemberProfile = NonNullable<
  Awaited<ReturnType<typeof getMemberProfile>>
>;

/**
 * One keyset-paginated batch of a member's comments and replies, newest first.
 * Inner helper without the owner check (for rollback-safe DB tests).
 */
export async function readMemberComments({
  userId,
  cursor,
  limit = MEMBER_ACTIVITY_PAGE_SIZE,
}: MemberActivityArgs) {
  const rows = await db
    .select({
      id: Comments.id,
      content: Comments.content,
      hasImage: sql<boolean>`${Comments.imageUrl} is not null`,
      hasGif: sql<boolean>`${Comments.gifUrl} is not null`,
      isReply: sql<boolean>`${Comments.parentId} is not null`,
      hidden: sql<boolean>`${Comments.hiddenAt} is not null`,
      createdAt: Comments.createdAt,
      createdKey: cursorTime(Comments.createdAt),
      projectId: Projects.id,
      projectTitle: Projects.title,
    })
    .from(Comments)
    .innerJoin(Projects, eq(Projects.id, Comments.projectId))
    .where(
      and(
        eq(Comments.userId, userId),
        afterCursor(cursor, Comments.createdAt, Comments.id),
      ),
    )
    .orderBy(desc(Comments.createdAt), desc(Comments.id))
    .limit(limit + 1);

  return toActivityPage(rows, limit);
}

/** One batch of a member's comments and replies, newest first. */
export async function getMemberComments(args: MemberActivityArgs) {
  await assertOwner();
  await connection();
  return readMemberComments(args);
}
export type MemberComment = Awaited<
  ReturnType<typeof getMemberComments>
>["items"][number];

/**
 * One keyset-paginated batch of a member's project reactions, newest first.
 * Inner helper without the owner check (for rollback-safe DB tests).
 */
export async function readMemberReactions({
  userId,
  cursor,
  limit = MEMBER_ACTIVITY_PAGE_SIZE,
}: MemberActivityArgs) {
  const rows = await db
    .select({
      id: Likes.id,
      type: Likes.type,
      createdAt: Likes.createdAt,
      createdKey: cursorTime(Likes.createdAt),
      projectId: Projects.id,
      projectTitle: Projects.title,
    })
    .from(Likes)
    .innerJoin(Projects, eq(Projects.id, Likes.projectId))
    .where(
      and(
        eq(Likes.userId, userId),
        afterCursor(cursor, Likes.createdAt, Likes.id),
      ),
    )
    .orderBy(desc(Likes.createdAt), desc(Likes.id))
    .limit(limit + 1);

  return toActivityPage(rows, limit);
}

/** One batch of a member's project reactions, newest first. */
export async function getMemberReactions(args: MemberActivityArgs) {
  await assertOwner();
  await connection();
  return readMemberReactions(args);
}
export type MemberReaction = Awaited<
  ReturnType<typeof getMemberReactions>
>["items"][number];

/**
 * One keyset-paginated batch of a member's project shares, newest first.
 * Inner helper without the owner check (for rollback-safe DB tests).
 */
export async function readMemberShares({
  userId,
  cursor,
  limit = MEMBER_ACTIVITY_PAGE_SIZE,
}: MemberActivityArgs) {
  const rows = await db
    .select({
      id: ProjectShares.id,
      channel: ProjectShares.channel,
      createdAt: ProjectShares.createdAt,
      createdKey: cursorTime(ProjectShares.createdAt),
      projectId: Projects.id,
      projectTitle: Projects.title,
    })
    .from(ProjectShares)
    .innerJoin(Projects, eq(Projects.id, ProjectShares.projectId))
    .where(
      and(
        eq(ProjectShares.userId, userId),
        afterCursor(cursor, ProjectShares.createdAt, ProjectShares.id),
      ),
    )
    .orderBy(desc(ProjectShares.createdAt), desc(ProjectShares.id))
    .limit(limit + 1);

  return toActivityPage(rows, limit);
}

/** One batch of a member's project shares, newest first. */
export async function getMemberShares(args: MemberActivityArgs) {
  await assertOwner();
  await connection();
  return readMemberShares(args);
}
export type MemberShare = Awaited<
  ReturnType<typeof getMemberShares>
>["items"][number];
