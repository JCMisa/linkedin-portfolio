"use server";

import { enforceLimit } from "@/lib/rate-limit";
import { authActionClient } from "@/lib/safe-action";
import {
  saveAllNotificationsRead,
  saveNotificationRead,
} from "./lib/notification-writes";
import { markNotificationReadSchema } from "./schemas";

/** Marks a single notification row read for the signed-in user. */
export const markNotificationRead = authActionClient
  .inputSchema(markNotificationReadSchema)
  .action(async ({ parsedInput: { notificationId }, ctx: { user } }) => {
    await enforceLimit(
      "notificationRead",
      user.userId,
      "marking notifications read",
    );
    await saveNotificationRead(user.id, notificationId);
    return { ok: true, notificationId };
  });

/** Marks all current notifications read and clears prior per-item markers. */
export const markAllNotificationsRead = authActionClient.action(
  async ({ ctx: { user } }) => {
    await saveAllNotificationsRead(user.id);
    return { ok: true };
  },
);
