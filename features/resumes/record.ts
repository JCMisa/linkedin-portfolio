import "server-only";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { ResumeDownloads, Users } from "@/db/schema";
import { checkLimit } from "@/lib/rate-limit";
import { isBotRequest, visitorHash } from "@/lib/visitor";

/**
 * Counts a resume view or download. Never throws and never blocks the
 * visitor: bots, repeats (one per visitor per resume per action per hour)
 * and errors are simply not counted. The IP is only used as a hash for that
 * hourly dedupe and is never stored in the database.
 */
export async function recordResumeEvent(
  req: NextRequest,
  resumeId: string,
  action: "view" | "download",
) {
  try {
    if (isBotRequest(req.headers)) return;

    const { allowed } = await checkLimit(
      "resumeEvent",
      `${action}:${resumeId}:${visitorHash(req.headers)}`,
    );
    if (!allowed) return;

    // Signed-in visitors are linked so the owner can see who opened it
    const { userId: clerkId } = await auth();
    let userId: number | null = null;
    if (clerkId) {
      const [row] = await db
        .select({ id: Users.id })
        .from(Users)
        .where(eq(Users.userId, clerkId))
        .limit(1);
      userId = row?.id ?? null;
    }

    await db.insert(ResumeDownloads).values({ resumeId, action, userId });
  } catch (error) {
    console.error("[resume] count failed", error);
  }
}
