import "server-only";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { ProjectViews } from "@/db/schema";
import { recordVisitorEvent } from "@/lib/analytics-recorder";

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
  return recordVisitorEvent({
    headers: req.headers,
    bucket: "postView",
    rateKey: projectId,
    logTag: "project-view",
    persist: async (userId) => {
      await db.insert(ProjectViews).values({ projectId, userId });
    },
  });
}
