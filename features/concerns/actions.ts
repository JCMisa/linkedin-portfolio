"use server";

import { and, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { db } from "@/db";
import { Concerns } from "@/db/schema";
import { ActionError } from "@/lib/errors";
import { enforceLimit } from "@/lib/rate-limit";
import { adminActionClient, authActionClient } from "@/lib/safe-action";
import { notifyOwnerOfConcern } from "./notify";
import { CONCERNS_TAG } from "./queries";
import {
  concernIdSchema,
  submitConcernSchema,
  updateConcernStatusSchema,
} from "./schemas";

/** A signed-in visitor sends a message; the owner gets an email. */
export const submitConcern = authActionClient
  .inputSchema(submitConcernSchema)
  .action(async ({ parsedInput, ctx: { user } }) => {
    await enforceLimit("concern", user.userId, "sending messages");

    const [row] = await db
      .insert(Concerns)
      .values({ ...parsedInput, userId: user.id })
      .returning({ id: Concerns.id });

    updateTag(CONCERNS_TAG); // public stats on /contact
    // Email after the response is sent, so the visitor never waits on Resend
    after(() => notifyOwnerOfConcern(parsedInput));
    return row;
  });

/** The sender removes one of their own messages. */
export const deleteMyConcern = authActionClient
  .inputSchema(concernIdSchema)
  .action(async ({ parsedInput: { id }, ctx: { user } }) => {
    const [row] = await db
      .delete(Concerns)
      .where(and(eq(Concerns.id, id), eq(Concerns.userId, user.id)))
      .returning({ id: Concerns.id });
    if (!row) throw new ActionError("Message not found.");
    updateTag(CONCERNS_TAG);
    return row;
  });

/** Owner only: move a message through new → in progress → resolved. */
export const updateConcernStatus = adminActionClient
  .inputSchema(updateConcernStatusSchema)
  .action(async ({ parsedInput: { id, status } }) => {
    const [row] = await db
      .update(Concerns)
      .set({
        status,
        resolvedAt: status === "resolved" ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(Concerns.id, id))
      .returning({ id: Concerns.id, status: Concerns.status });
    if (!row) throw new ActionError("Message not found.");
    updateTag(CONCERNS_TAG);
    return row;
  });

/** Owner only: permanently remove any message (spam clean-up). */
export const deleteConcern = adminActionClient
  .inputSchema(concernIdSchema)
  .action(async ({ parsedInput: { id } }) => {
    const [row] = await db
      .delete(Concerns)
      .where(eq(Concerns.id, id))
      .returning({ id: Concerns.id });
    if (!row) throw new ActionError("Message not found.");
    updateTag(CONCERNS_TAG);
    return row;
  });
