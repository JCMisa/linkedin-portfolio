import "server-only";
import { and, desc, eq, isNull, isNotNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { Comments, Projects, Users, type UsersType } from "@/db/schema";
import {
  activityLink,
  activityText,
  activityWho,
} from "@/features/admin/activity";
import { readActivityPage } from "@/features/admin/activity-queries";
import { assertOwner } from "@/features/admin/guard";
import { env } from "@/lib/env";
import { isOwner } from "@/lib/auth";
import { NOTIFICATIONS_LIMIT } from "./constants";
import type { Notification, Notifications } from "./types";

/*
 * Notifications are read from the rows themselves (nothing is copied into a
 * table), so deleting a comment, a reaction or an account removes them too.
 * The owner's bell is the activity feed; everyone else's is the owner's
 * replies to their comments. "Unread" means newer than the person's
 * `notificationsSeenAt`. Never cached: it's per person.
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
      : await replyItems(user.id, ownerClerkId);
  const seenAt = user.notificationsSeenAt?.getTime() ?? 0;
  const marked = items.map((item) => ({
    ...item,
    unread: Date.parse(item.at) > seenAt,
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

/** Comment excerpts stay short: the row links to the full reply. */
const EXCERPT = 140;

/**
 * The owner's replies to this person: those answering one of their comments
 * or replies (older replies don't say which, so the top-level comment's
 * author counts). Hidden replies never show.
 */
async function replyItems(
  userId: number,
  ownerClerkId: string,
): Promise<Item[]> {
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
