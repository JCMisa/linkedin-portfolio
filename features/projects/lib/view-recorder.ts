import "server-only";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { ProjectViews } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { checkLimit } from "@/lib/rate-limit";
import { isBotRequest, visitorHash } from "@/lib/visitor";

/**
 * Counts a unique project impression. Never throws and never blocks the
 * visitor: bots, repeats (one per visitor per project per hour) and errors
 * are simply not counted. The IP is only used as a hash for that hourly
 * dedupe and is never stored in the database.
 */
export async function recordProjectView(
  req: Pick<NextRequest, "headers">,
  projectId: string,
): Promise<boolean> {
  try {
    if (isBotRequest(req.headers)) return false;

    const { allowed } = await checkLimit(
      "postView",
      `${projectId}:${visitorHash(req.headers)}`,
    );
    if (!allowed) return false;

    const user = await getSessionUser();
    await db.insert(ProjectViews).values({
      projectId,
      userId: user?.id ?? null,
    });
    return true;
  } catch (error) {
    console.error("[project-view] count failed", error);
    return false;
  }
}
