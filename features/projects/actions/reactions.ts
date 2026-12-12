"use server";

import { and, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { Likes } from "@/db/schema";
import { enforceLimit } from "@/lib/rate-limit";
import { authActionClient } from "@/lib/safe-action";
import { TOP_REACTIONS, type ReactionSummary } from "../lib/reactions";
import { getReactionCounts, LIKES_TAG } from "../queries";
import { setProjectReactionSchema } from "../schemas";

/**
 * Sets, changes or (with `type: null`) removes the signed-in user's reaction
 * on a project. Returns the project's new reaction summary.
 */
export const setProjectReaction = authActionClient
  .inputSchema(setProjectReactionSchema)
  .action(async ({ parsedInput: { projectId, type }, ctx: { user } }) => {
    await enforceLimit("like", user.userId, "reacting");

    if (type === null) {
      await db
        .delete(Likes)
        .where(and(eq(Likes.projectId, projectId), eq(Likes.userId, user.id)));
    } else {
      // One reaction per user per project (unique index), so this can't
      // create a duplicate even when two requests race.
      await db
        .insert(Likes)
        .values({ projectId, userId: user.id, type })
        .onConflictDoUpdate({
          target: [Likes.userId, Likes.projectId],
          set: { type, updatedAt: new Date() },
        });
    }

    const counts = await getReactionCounts(projectId);
    updateTag(LIKES_TAG); // counts and reaction lists
    return {
      myReaction: type,
      total: counts.reduce((sum, r) => sum + r.count, 0),
      top: counts.slice(0, TOP_REACTIONS),
    } satisfies ReactionSummary;
  });
