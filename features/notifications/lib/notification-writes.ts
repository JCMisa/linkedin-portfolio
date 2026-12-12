import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { NotificationReads, Users } from "@/db/schema";

/** Marks one notification row read for `userId` (idempotent). */
export async function saveNotificationRead(
  userId: number,
  notificationId: string,
) {
  await db
    .insert(NotificationReads)
    .values({ userId, notificationId })
    .onConflictDoNothing();
}

/**
 * Marks all current notifications read for `userId` by advancing
 * `notificationsSeenAt` and clearing superseded per-item read markers.
 */
export async function saveAllNotificationsRead(userId: number) {
  await db
    .update(Users)
    .set({ notificationsSeenAt: new Date() })
    .where(eq(Users.id, userId));
  await db
    .delete(NotificationReads)
    .where(eq(NotificationReads.userId, userId));
}
