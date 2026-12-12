import "server-only";
import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  CommentMentions,
  CommentReactions,
  Comments,
  NotificationReads,
  Projects,
  Users,
  type UsersType,
} from "@/db/schema";
import {
  activityLink,
  activityText,
  activityWho,
} from "@/features/admin/activity";
import { readActivityPage } from "@/features/admin/activity-queries";
import { assertOwner } from "@/features/admin/guard";
import { activityVerb } from "@/features/projects/lib/post";
import { env } from "@/lib/env";
import { isOwner } from "@/lib/auth";
import { NOTIFICATIONS_LIMIT } from "./constants";
import type { Notification, Notifications } from "./types";

/*
 * Notifications are read from the rows themselves (nothing is copied into a
 * table), so deleting a comment, a reaction or an account removes them too.
 * The owner's bell is the activity feed; everyone else's is the owner's
 * replies and comment reactions, plus `@mentions` from any member. "Unread"
 * means newer than `notificationsSeenAt` and not individually marked read
 * in `notification_reads`. Never cached: it's per person.
 */

type Recipient = Pick<UsersType, "id" | "userId" | "notificationsSeenAt">;

/** The bell of the signed-in user (pass the session's own row). */
export async function getMyNotifications(user: Recipient) {
  if (isOwner(user)) await assertOwner();
  return readNotifications(user, env.OWNER_CLERK_USER_ID);
}

/**
 * The reads behind `getMyNotifications`, without the session check (database
 * tests call it with their own owner). Only ever pass it the session user.
 */
export async function readNotifications(
  user: Recipient,
  ownerClerkId: string,
): Promise<Notifications> {
  const items =
    user.userId === ownerClerkId
      ? await ownerItems(ownerClerkId)
      : await visitorItems(user.id, ownerClerkId);
  const seenAt = user.notificationsSeenAt?.getTime() ?? 0;
  const candidateIds = items
    .filter((item) => Date.parse(item.at) > seenAt)
    .map((item) => item.id);
  const readRows = candidateIds.length
    ? await db
        .select({ id: NotificationReads.notificationId })
        .from(NotificationReads)
        .where(
          and(
            eq(NotificationReads.userId, user.id),
            inArray(NotificationReads.notificationId, candidateIds),
          ),
        )
    : [];
  const readSet = new Set(readRows.map((r) => r.id));
  const marked = items.map((item) => ({
    ...item,
    unread: Date.parse(item.at) > seenAt && !readSet.has(item.id),
  }));
  return {
    items: marked,
    // Counted within the list: it holds more than the badge can show
    unread: marked.filter((item) => item.unread).length,
  };
}

type Item = Omit<Notification, "unread">;

/** The newest of everything visitors did. */
async function ownerItems(ownerClerkId: string): Promise<Item[]> {
  const { items } = await readActivityPage({
    ownerClerkId,
    limit: NOTIFICATIONS_LIMIT,
  });
  return items.map((event) => ({
    id: `${event.kind}-${event.id}`,
    kind: event.kind,
    who: activityWho(event),
    image: event.image,
    text: activityText(event),
    quote:
      event.kind === "comment" || event.kind === "reply" ? event.detail : null,
    href: activityLink(event),
    hidden: event.hidden,
    at: event.at.toISOString(),
  }));
}

/** Comment excerpts stay short: the row links to the full comment or reply. */
const EXCERPT = 140;

async function visitorItems(
  userId: number,
  ownerClerkId: string,
): Promise<Item[]> {
  const [replies, reactions, mentions] = await Promise.all([
    replyItems(userId, ownerClerkId),
    commentReactionItems(userId, ownerClerkId),
    mentionItems(userId),
  ]);
  const replyCommentIds = new Set(replies.map((r) => r.commentId));
  const merged: Item[] = [
    ...replies.map(({ commentId: _id, ...item }) => item),
    ...reactions,
    ...mentions
      .filter((m) => !replyCommentIds.has(m.commentId))
      .map(({ commentId: _id, ...item }) => item),
  ];
  merged.sort((a, b) => {
    const diff = Date.parse(b.at) - Date.parse(a.at);
    return diff !== 0 ? diff : b.id.localeCompare(a.id);
  });
  return merged.slice(0, NOTIFICATIONS_LIMIT);
}

/**
 * The owner's replies to this person: those answering one of their comments
 * or replies (older replies don't say which, so the top-level comment's
 * author counts). Hidden replies never show.
 */
async function replyItems(
  userId: number,
  ownerClerkId: string,
): Promise<Array<Item & { commentId: string }>> {
  const answered = alias(Comments, "answered");
  const rows = await db
    .select({
      id: Comments.id,
      projectId: Comments.projectId,
      project: Projects.title,
      who: Users.name,
      image: Users.image,
      quote: sql<
        string | null
      >`nullif(left(${Comments.content}, ${EXCERPT}), '')`,
      at: Comments.createdAt,
    })
    .from(Comments)
    .innerJoin(Users, eq(Users.id, Comments.userId))
    .innerJoin(Projects, eq(Projects.id, Comments.projectId))
    .innerJoin(
      answered,
      eq(
        answered.id,
        sql`coalesce(${Comments.replyToId}, ${Comments.parentId})`,
      ),
    )
    .where(
      and(
        eq(Users.userId, ownerClerkId),
        eq(answered.userId, userId),
        isNotNull(Comments.parentId),
        isNull(Comments.hiddenAt),
      ),
    )
    .orderBy(desc(Comments.createdAt), desc(Comments.id))
    .limit(NOTIFICATIONS_LIMIT);

  return rows.map((row) => ({
    commentId: row.id,
    id: `reply-${row.id}`,
    kind: "reply" as const,
    who: row.who,
    image: row.image,
    text: `replied to your comment on ${row.project}`,
    quote: row.quote,
    href: `/projects/${row.projectId}?comment=${row.id}`,
    hidden: false,
    at: row.at.toISOString(),
  }));
}

/**
 * The owner's reactions to visible comments or replies authored by `userId`.
 */
async function commentReactionItems(
  userId: number,
  ownerClerkId: string,
): Promise<Item[]> {
  const rows = await db
    .select({
      id: CommentReactions.id,
      type: CommentReactions.type,
      commentId: Comments.id,
      projectId: Comments.projectId,
      project: Projects.title,
      who: Users.name,
      image: Users.image,
      quote: sql<
        string | null
      >`nullif(left(${Comments.content}, ${EXCERPT}), '')`,
      at: CommentReactions.createdAt,
    })
    .from(CommentReactions)
    .innerJoin(Comments, eq(Comments.id, CommentReactions.commentId))
    .innerJoin(Users, eq(Users.id, CommentReactions.userId))
    .innerJoin(Projects, eq(Projects.id, Comments.projectId))
    .where(
      and(
        eq(Users.userId, ownerClerkId),
        eq(Comments.userId, userId),
        isNull(Comments.hiddenAt),
      ),
    )
    .orderBy(desc(CommentReactions.createdAt), desc(CommentReactions.id))
    .limit(NOTIFICATIONS_LIMIT);

  return rows.map((row) => ({
    id: `comment_reaction-${row.id}`,
    kind: "comment_reaction" as const,
    who: row.who,
    image: row.image,
    text: activityVerb(
      { kind: "reaction", reaction: row.type },
      `your comment on ${row.project}`,
    ),
    quote: row.quote,
    href: `/projects/${row.projectId}?comment=${row.commentId}`,
    hidden: false,
    at: row.at.toISOString(),
  }));
}

/**
 * Non-self `@mentions` of `userId` in visible comments or replies.
 */
async function mentionItems(
  userId: number,
): Promise<Array<Item & { commentId: string }>> {
  const rows = await db
    .select({
      commentId: Comments.id,
      projectId: Comments.projectId,
      project: Projects.title,
      who: Users.name,
      image: Users.image,
      quote: sql<
        string | null
      >`nullif(left(${Comments.content}, ${EXCERPT}), '')`,
      at: Comments.createdAt,
    })
    .from(CommentMentions)
    .innerJoin(Comments, eq(Comments.id, CommentMentions.commentId))
    .innerJoin(Users, eq(Users.id, Comments.userId))
    .innerJoin(Projects, eq(Projects.id, Comments.projectId))
    .where(
      and(
        eq(CommentMentions.mentionedUserId, userId),
        ne(Comments.userId, userId),
        isNull(Comments.hiddenAt),
      ),
    )
    .orderBy(desc(Comments.createdAt), desc(Comments.id))
    .limit(NOTIFICATIONS_LIMIT);

  return rows.map((row) => ({
    commentId: row.commentId,
    id: `mention-${row.commentId}`,
    kind: "mention" as const,
    who: row.who,
    image: row.image,
    text: `mentioned you in a comment on ${row.project}`,
    quote: row.quote,
    href: `/projects/${row.projectId}?comment=${row.commentId}`,
    hidden: false,
    at: row.at.toISOString(),
  }));
}
