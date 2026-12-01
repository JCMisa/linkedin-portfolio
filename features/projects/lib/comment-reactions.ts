import "server-only";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { CommentReactions } from "@/db/schema";
import { TOP_REACTIONS, type ReactionCount } from "./reactions";

/** A comment's reaction total and its most used types. */
export async function getReactionTotals(commentId: string) {
  const counts: ReactionCount[] = await db
    .select({ type: CommentReactions.type, count: count() })
    .from(CommentReactions)
    .where(eq(CommentReactions.commentId, commentId))
    .groupBy(CommentReactions.type)
    .orderBy(desc(count()), CommentReactions.type);
  return {
    total: counts.reduce((sum, r) => sum + r.count, 0),
    top: counts.slice(0, TOP_REACTIONS),
  };
}
