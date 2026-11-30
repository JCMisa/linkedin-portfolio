"use server";

import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { Users } from "@/db/schema";
import { ActionError } from "@/lib/errors";
import { adminActionClient } from "@/lib/safe-action";
import { adjustCallsSchema } from "./schemas";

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
