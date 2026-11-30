"use server";

import { and, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { ContactInquiries } from "@/db/schema";
import { ActionError } from "@/lib/errors";
import { CONCERNS_TAG } from "@/features/concerns/queries";
import {
  concernIdSchema,
  updateConcernStatusSchema,
} from "@/features/concerns/schemas";
import { adminActionClient, authActionClient } from "@/lib/safe-action";
import { updateInquirySchema } from "./schemas";

/** A visitor may only edit an inquiry they created themselves. */
export const updateInquiry = authActionClient
  .inputSchema(updateInquirySchema)
  .action(async ({ parsedInput: { id, email, ...fields }, ctx: { user } }) => {
    const [row] = await db
      .update(ContactInquiries)
      .set({ ...fields, email: email || null })
      .where(
        and(eq(ContactInquiries.id, id), eq(ContactInquiries.userId, user.id)),
      )
      .returning({ id: ContactInquiries.id });

    if (!row) throw new ActionError("Inquiry not found.");
    return row;
  });

/**
 * Owner only: move a voice call through new → in progress → resolved. Stored
 * in isReviewed + actionTaken (read back by features/admin/inbox-queries.ts).
 */
export const updateInquiryStatus = adminActionClient
  .inputSchema(updateConcernStatusSchema)
  .action(async ({ parsedInput: { id, status } }) => {
    const [row] = await db
      .update(ContactInquiries)
      .set({
        isReviewed: status !== "new",
        actionTaken: status === "resolved" ? "resolved" : "pending",
      })
      .where(eq(ContactInquiries.id, id))
      .returning({ id: ContactInquiries.id });

    if (!row) throw new ActionError("Inquiry not found.");
    return { id: row.id, status };
  });

/**
 * Owner only: permanently remove a voice inquiry and its transcript. The
 * caller's used credit is not given back.
 */
export const deleteInquiry = adminActionClient
  .inputSchema(concernIdSchema)
  .action(async ({ parsedInput: { id } }) => {
    const [row] = await db
      .delete(ContactInquiries)
      .where(eq(ContactInquiries.id, id))
      .returning({ id: ContactInquiries.id });
    if (!row) throw new ActionError("Inquiry not found.");
    updateTag(CONCERNS_TAG); // voice-call count on /contact
    return row;
  });

/**
 * The caller removes one of their own voice calls (summary and transcript).
 * The credit it used is not given back.
 */
export const deleteMyInquiry = authActionClient
  .inputSchema(concernIdSchema)
  .action(async ({ parsedInput: { id }, ctx: { user } }) => {
    const [row] = await db
      .delete(ContactInquiries)
      .where(
        and(eq(ContactInquiries.id, id), eq(ContactInquiries.userId, user.id)),
      )
      .returning({ id: ContactInquiries.id });
    if (!row) throw new ActionError("Call not found.");
    updateTag(CONCERNS_TAG);
    return row;
  });
