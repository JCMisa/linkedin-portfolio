import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { CHAT_MODEL } from "@/features/chatbot/constants";
import { CONCERNS_TAG } from "@/features/concerns/queries";
import { db } from "@/db";
import { ContactInquiries } from "@/db/schema";
import {
  extractedInquirySchema,
  processInquirySchema,
  sanitizePromptName,
} from "@/features/contact/schemas";
import {
  callTicketKey,
  TICKET_TTL_SECONDS,
} from "@/features/contact/lib/vapi-server";
import { getSessionUser } from "@/lib/auth";
import { checkLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { redis } from "@/lib/redis";

/**
 * POST /api/process-inquiry
 * Turns a finished voice call's transcript into a structured inquiry and
 * saves it for the signed-in user. The call's credit was already spent when
 * it started (POST /api/voice/call); this only accepts a call that endpoint
 * created for this user, once.
 */
export async function POST(req: NextRequest) {
  // 1. Identify the caller from the session — never trust ids from the body
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Validate the transcript
  const parsed = processInquirySchema.safeParse(
    await req.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 },
    );
  }
  const { callId, messages } = parsed.data;

  // 3. Cap bursts before spending tokens on Gemini
  const limit = await checkLimit("inquiry", user.userId); // Clerk id, same key space as chat
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many requests. Please wait ${limit.retryAfterSec}s and try again.`,
        retryAfterSeconds: limit.retryAfterSec,
      },
      { status: 429, headers: rateLimitHeaders(limit) },
    );
  }

  // 4. Redeem the call's one-time ticket (atomic, so it works exactly once)
  const ticket = callTicketKey(callId);
  let owner: unknown;
  try {
    owner = await redis.getdel(ticket);
  } catch (error) {
    console.error("[process-inquiry] ticket store", error);
    return NextResponse.json(
      { error: "Couldn't save the call right now. Please try again." },
      { status: 503 },
    );
  }
  if (Number(owner) !== user.id) {
    return NextResponse.json(
      { error: "This call can't be saved. It may have been saved already." },
      { status: 403 },
    );
  }

  try {
    // 5. Structured extraction — the SDK validates the output against the schema
    const { output } = await generateText({
      model: google(CHAT_MODEL),
      output: Output.object({ schema: extractedInquirySchema }),
      temperature: 0.2,
      system:
        "You are the secretary for a software developer's portfolio. " +
        "Extract contact details from a call transcript between the AI " +
        "assistant (JCM) and a visitor. Only use facts stated in the transcript.",
      prompt:
        `If the visitor never states their name, use "${sanitizePromptName(user.name)}".\n\n` +
        `TRANSCRIPT (JSON):\n${JSON.stringify(messages)}`,
    });

    // 6. Save the inquiry, owned by this user
    const [saved] = await db
      .insert(ContactInquiries)
      .values({ ...output, userId: user.id, rawTranscript: messages })
      .returning();

    revalidateTag(CONCERNS_TAG, "max"); // voice-call count on /contact
    return NextResponse.json(saved);
  } catch (error) {
    console.error("[process-inquiry]", error);
    // Give the ticket back so "Try again" works for the same call
    await redis
      .set(ticket, user.id, { ex: TICKET_TTL_SECONDS })
      .catch((e) => console.error("[process-inquiry] ticket restore", e));
    return NextResponse.json(
      { error: "AI processing failed. Please try again." },
      { status: 500 },
    );
  }
}
