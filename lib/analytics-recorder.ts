import "server-only";
import type { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { checkLimit, type RateLimitName } from "@/lib/rate-limit";
import { isBotRequest, visitorHash } from "@/lib/visitor";

interface VisitorEventOptions {
  headers: NextRequest["headers"];
  bucket: RateLimitName;
  rateKey: string;
  logTag: string;
  persist: (userId: number | null) => Promise<void>;
}

/**
 * Shared analytics gate: drops bots, enforces an hourly IP-hash dedupe bucket,
 * resolves the optional signed-in user via `getSessionUser()`, and calls
 * `persist(userId)`. Never throws and never blocks the visitor.
 */
export async function recordVisitorEvent({
  headers,
  bucket,
  rateKey,
  logTag,
  persist,
}: VisitorEventOptions): Promise<boolean> {
  try {
    if (isBotRequest(headers)) return false;

    const { allowed } = await checkLimit(
      bucket,
      `${rateKey}:${visitorHash(headers)}`,
    );
    if (!allowed) return false;

    const user = await getSessionUser();
    await persist(user?.id ?? null);
    return true;
  } catch (error) {
    console.error(`[${logTag}] count failed`, error);
    return false;
  }
}
