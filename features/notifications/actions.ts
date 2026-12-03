"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { Users } from "@/db/schema";
import { authActionClient } from "@/lib/safe-action";

/** Opening the bell marks everything seen, on the signed-in user's own row. */
export const markNotificationsSeen = authActionClient.action(
  async ({ ctx: { user } }) => {
    await db
      .update(Users)
      .set({ notificationsSeenAt: new Date() })
      .where(eq(Users.id, user.id));
    return { ok: true };
  },
);
