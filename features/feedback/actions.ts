"use server";

import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { Feedback } from "@/db/schema";
import { ActionError } from "@/lib/errors";
import { enforceLimit } from "@/lib/rate-limit";
import { adminActionClient, authActionClient } from "@/lib/safe-action";
import { FEEDBACK_TAG } from "./queries";
import { reviewFeedbackSchema, submitFeedbackSchema } from "./schemas";

/**
 * Creates or replaces the signed-in user's feedback. Any edit goes back to
 * "pending", so an approved entry can't be changed after review.
 */
export const submitFeedback = authActionClient
  .inputSchema(submitFeedbackSchema)
  .action(async ({ parsedInput, ctx: { user } }) => {
    await enforceLimit("feedback", user.userId, "sending feedback");

    const values = {
      ...parsedInput,
      headline: parsedInput.headline || null,
      status: "pending" as const,
      reviewedAt: null,
      updatedAt: new Date(),
    };
    const [row] = await db
      .insert(Feedback)
      .values({ ...values, userId: user.id })
      .onConflictDoUpdate({ target: Feedback.userId, set: values })
      .returning({ id: Feedback.id, status: Feedback.status });

    // A previously approved entry leaves the public list until re-reviewed
    updateTag(FEEDBACK_TAG);
    return row;
  });

/** Removes the signed-in user's own feedback. */
export const deleteMyFeedback = authActionClient.action(
  async ({ ctx: { user } }) => {
    await db.delete(Feedback).where(eq(Feedback.userId, user.id));
    updateTag(FEEDBACK_TAG);
    return { deleted: true };
  },
);

/** Owner only: approve (publish), reject, or undo back to pending. */
export const reviewFeedback = adminActionClient
  .inputSchema(reviewFeedbackSchema)
  .action(async ({ parsedInput: { id, status } }) => {
    const [row] = await db
      .update(Feedback)
      .set({ status, reviewedAt: status === "pending" ? null : new Date() })
      .where(eq(Feedback.id, id))
      .returning({ id: Feedback.id, status: Feedback.status });
    if (!row) throw new ActionError("That feedback no longer exists.");

    updateTag(FEEDBACK_TAG);
    return row;
  });
