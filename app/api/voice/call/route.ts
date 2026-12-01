import { and, eq, gt, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { Users } from "@/db/schema";
import { VOICE_CALL_MAX_SECONDS } from "@/features/contact/constants";
import { reserveDailyCall } from "@/features/contact/lib/daily-cap";
import {
  callTicketKey,
  createWebCall,
  TICKET_TTL_SECONDS,
} from "@/features/contact/lib/vapi-server";
import { getSessionUser, isOwner } from "@/lib/auth";
import { checkLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { redis } from "@/lib/redis";

/**
 * POST /api/voice/call
 * Spends one call credit and creates a voice call on Vapi with the
 * server's assistant config (which sets the time limit), within the
 * site-wide daily cap. Returns only what the browser needs to join it.
 */
export async function POST() {
  // 1. Identify the caller from the session, never from the request
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in first." },
      { status: 401 },
    );
  }

  // 2. Cap bursts (each created call is billed by Vapi)
  const limit = await checkLimit("voiceCall", user.userId);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many calls in a short time. Please wait ${limit.retryAfterSec}s and try again.`,
      },
      { status: 429, headers: rateLimitHeaders(limit) },
    );
  }

  // 3. Spend the credit before creating anything, atomically
  const [spent] = await db
    .update(Users)
    .set({ remainingContactReq: sql`${Users.remainingContactReq} - 1` })
    .where(and(eq(Users.id, user.id), gt(Users.remainingContactReq, 0)))
    .returning({ remaining: Users.remainingContactReq });
  if (!spent) {
    return NextResponse.json(
      { error: "You've used all your calls.", remaining: 0 },
      { status: 403 },
    );
  }

  const refund = () =>
    db
      .update(Users)
      .set({ remainingContactReq: sql`${Users.remainingContactReq} + 1` })
      .where(eq(Users.id, user.id));

  // 4. Create the call; nothing is used if the day is full or if Vapi or
  // Redis fails
  let releaseSlot: (() => Promise<void>) | null = null;
  try {
    // Site-wide daily ceiling; the owner can always test
    if (!isOwner(user)) {
      releaseSlot = await reserveDailyCall();
      if (!releaseSlot) {
        await refund();
        return NextResponse.json(
          {
            error:
              "The assistant has reached today's call limit. Your call wasn't used. Try again tomorrow, or send John a message.",
          },
          { status: 429 },
        );
      }
    }

    const call = await createWebCall(user.name);
    await redis.set(callTicketKey(call.id), user.id, {
      ex: TICKET_TTL_SECONDS,
    });
    return NextResponse.json({
      id: call.id,
      webCallUrl: call.webCallUrl,
      maxDurationSeconds: VOICE_CALL_MAX_SECONDS,
      remaining: spent.remaining,
    });
  } catch (error) {
    console.error("[voice/call]", error);
    await releaseSlot?.().catch((e) => console.error("[voice/call] slot", e));
    await refund().catch((e) => console.error("[voice/call] refund", e));
    return NextResponse.json(
      { error: "Couldn't start the call. Your call wasn't used." },
      { status: 502 },
    );
  }
}
