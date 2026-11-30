import "server-only";
import { createHash } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { ResumeDownloads, Users } from "@/db/schema";
import { checkLimit } from "@/lib/rate-limit";

// Link previews, crawlers and scripts shouldn't count
const BOT_UA =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|discord|telegram|microlink|headless|curl|wget|python|node-fetch|axios/i;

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
    if (BOT_UA.test(req.headers.get("user-agent") ?? "")) return;

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    const visitor = createHash("sha256").update(ip).digest("hex").slice(0, 32);
    const { allowed } = await checkLimit(
      "resumeEvent",
      `${action}:${resumeId}:${visitor}`,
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
