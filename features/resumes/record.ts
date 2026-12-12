import "server-only";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { ResumeDownloads } from "@/db/schema";
import { recordVisitorEvent } from "@/lib/analytics-recorder";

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
  await recordVisitorEvent({
    headers: req.headers,
    bucket: "resumeEvent",
    rateKey: `${action}:${resumeId}`,
    logTag: "resume",
    persist: async (userId) => {
      await db.insert(ResumeDownloads).values({ resumeId, action, userId });
    },
  });
}
