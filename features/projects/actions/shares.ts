"use server";

import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import { ProjectShares } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { checkLimit } from "@/lib/rate-limit";
import { actionClient } from "@/lib/safe-action";
import { visitorHash } from "@/lib/visitor";
import { SHARES_TAG } from "../queries";
import { recordShareSchema } from "../schemas";

/**
 * Counts a share of a project. Public: signed-out visitors share too. A
 * signed-in visitor's share is linked to their account.
 */
export const recordShare = actionClient
  .inputSchema(recordShareSchema)
  .action(async ({ parsedInput: { projectId, channel } }) => {
    const { allowed } = await checkLimit("share", visitorHash(await headers()));
    if (!allowed) return { recorded: false };

    const user = await getSessionUser();
    await db
      .insert(ProjectShares)
      .values({ projectId, channel, userId: user?.id ?? null });

    updateTag(SHARES_TAG);
    return { recorded: true };
  });
