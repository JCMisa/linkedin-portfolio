"use server";

import { updateTag } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { Users } from "@/db/schema";
import { ActionError } from "@/lib/errors";
import { enforceLimit } from "@/lib/rate-limit";
import { adminActionClient, authActionClient } from "@/lib/safe-action";
import { USERS_TAG } from "./queries";
import { adjustCallsSchema, headlineSchema } from "./schemas";

/**
 * Owner only: add voice-assistant calls to an account (or take back a grant).
 * One SQL update, so it can't race with a call spending a credit; the balance
 * never drops below zero.
 */
export const adjustCalls = adminActionClient
  .inputSchema(adjustCallsSchema)
  .action(async ({ parsedInput: { userId, delta } }) => {
    const [row] = await db
      .update(Users)
      .set({
        remainingContactReq: sql`greatest(${Users.remainingContactReq} + ${delta}, 0)`,
      })
      .where(eq(Users.id, userId))
      .returning({ remaining: Users.remainingContactReq });

    if (!row) throw new ActionError("That account no longer exists.");
    return row;
  });

/** Updates the signed-in member's public headline shown under their name. */
export const updateHeadline = authActionClient
  .inputSchema(headlineSchema)
  .action(async ({ parsedInput: { headline }, ctx }) => {
    await enforceLimit("headline", ctx.user.userId, "updating your headline");
    const [row] = await db
      .update(Users)
      .set({ headline: headline || null, updatedAt: new Date() })
      .where(eq(Users.id, ctx.user.id))
      .returning({ headline: Users.headline });

    if (!row) throw new ActionError("That account no longer exists.");
    updateTag(USERS_TAG);
    return row;
  });
