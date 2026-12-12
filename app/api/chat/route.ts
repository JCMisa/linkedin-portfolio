import { google } from "@ai-sdk/google";
import { streamText } from "ai";
import { after, NextRequest, NextResponse } from "next/server";
import {
  CHAT_DAILY_USER_LIMIT,
  CHAT_MODEL,
  CHAT_RESTING_MESSAGE,
  type ChatOutcome,
} from "@/features/chatbot/constants";
import {
  classifyChatOutcome,
  recordChatLog,
} from "@/features/chatbot/lib/analytics";
import { getPortfolioKnowledge } from "@/features/chatbot/lib/knowledge";
import {
  buildChatMessages,
  buildChatSystemPrompt,
} from "@/features/chatbot/lib/prompt";
import {
  getChatQuotaStatus,
  reserveChatQuota,
  type ReserveChatQuotaResult,
} from "@/features/chatbot/lib/quota";
import {
  chatRequestSchema,
  type ChatHistoryMessage,
} from "@/features/chatbot/schemas";
import { getSessionUser, isOwner } from "@/lib/auth";
import { checkLimit, rateLimitHeaders } from "@/lib/rate-limit";

const PRIVATE_NO_STORE = { "Cache-Control": "private, no-store" } as const;

function remainingHeader(
  remaining: number | null,
): Record<string, string> | undefined {
  if (remaining === null) return undefined;
  return { "X-Chat-Remaining": String(remaining) };
}

function restoredRemaining(remaining: number | null): number | null {
  if (remaining === null) return null;
  return Math.min(CHAT_DAILY_USER_LIMIT, remaining + 1);
}

function isUpstreamQuotaError(error: unknown, depth = 0): boolean {
  if (!error || depth > 3 || typeof error !== "object") return false;
  const record = error as Record<string, unknown>;
  if (record.statusCode === 429 || record.status === 429) return true;
  if (
    typeof record.message === "string" &&
    /\b429\b|resource_exhausted|quota|rate limit/i.test(record.message)
  ) {
    return true;
  }
  return (
    isUpstreamQuotaError(record.lastError, depth + 1) ||
    isUpstreamQuotaError(record.cause, depth + 1)
  );
}

async function pullFirstTextChunk(
  iterator: AsyncIterator<{
    type: string;
    text?: string;
    error?: unknown;
  }>,
): Promise<string> {
  while (true) {
    const step = await iterator.next();
    if (step.done) return "";
    const part = step.value;
    if (part.type === "error") throw part.error;
    if (part.type === "abort") throw new Error("Chat generation aborted");
    if (part.type === "text-delta" && part.text && part.text.length > 0) {
      return part.text;
    }
  }
}

type StreamFinish = { ok: true; replyText: string } | { ok: false };

function createTextStreamFromIterator(
  firstText: string,
  iterator: AsyncIterator<{
    type: string;
    text?: string;
    error?: unknown;
  }>,
  onFinish: (result: StreamFinish) => void,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const chunks = [firstText];
  let sentFirst = false;
  let finished = false;
  const finish = (result: StreamFinish) => {
    if (finished) return;
    finished = true;
    onFinish(result);
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!sentFirst) {
        sentFirst = true;
        controller.enqueue(encoder.encode(firstText));
        return;
      }
      try {
        const nextText = await pullFirstTextChunk(iterator);
        if (!nextText) {
          finish({ ok: true, replyText: chunks.join("") });
          controller.close();
          return;
        }
        chunks.push(nextText);
        controller.enqueue(encoder.encode(nextText));
      } catch (error) {
        console.error("[chat] stream pull failed", error);
        finish({ ok: false });
        controller.error(
          error instanceof Error ? error : new Error("Chat stream failed"),
        );
      }
    },
    async cancel() {
      finish({ ok: true, replyText: chunks.join("") });
      try {
        await iterator.return?.();
      } catch {
        // Stream already closed or aborted
      }
    },
  });
}

function quotaDeniedResponse(
  quota: Extract<ReserveChatQuotaResult, { allowed: false }>,
) {
  const isGlobal = quota.reason === "global_limit";
  const msg = isGlobal
    ? CHAT_RESTING_MESSAGE
    : `You've reached today's ${CHAT_DAILY_USER_LIMIT}-question limit. Please come back tomorrow or reach out on the [Contact page](/contact)!`;
  return NextResponse.json(
    {
      error: msg,
      response: msg,
      code: quota.reason,
      globalExhausted: isGlobal,
      remaining: quota.remaining,
    },
    { status: 429, headers: remainingHeader(quota.remaining) },
  );
}

async function generateChatStream(
  messages: readonly ChatHistoryMessage[],
  message: string,
  remaining: number | null,
  release: () => Promise<void>,
  onLogTurn: (done: Promise<StreamFinish>) => void,
  onEmptyOutcome: () => void,
): Promise<Response> {
  const knowledge = await getPortfolioKnowledge();
  const result = streamText({
    model: google(CHAT_MODEL),
    system: buildChatSystemPrompt(knowledge),
    messages: buildChatMessages(messages, message),
    temperature: 0.3,
    topP: 0.8,
    topK: 40,
  });

  const iterator = result.stream[Symbol.asyncIterator]();
  const firstText = await pullFirstTextChunk(iterator);
  if (!firstText) {
    await release().catch((e) => console.error("[chat] release", e));
    onEmptyOutcome();
    const restored = restoredRemaining(remaining);
    return NextResponse.json(
      { error: "No response from AI model", remaining: restored },
      { status: 500, headers: remainingHeader(restored) },
    );
  }

  let resolveStream!: (result: StreamFinish) => void;
  const streamDone = new Promise<StreamFinish>((resolve) => {
    resolveStream = resolve;
  });
  onLogTurn(streamDone);

  return new Response(
    createTextStreamFromIterator(firstText, iterator, resolveStream),
    {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        ...PRIVATE_NO_STORE,
        ...remainingHeader(remaining),
      },
    },
  );
}

/**
 * GET /api/chat
 * Returns the signed-in visitor's daily chatbot quota status (never cached).
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in first to access JCM AI chatbot." },
      { status: 401, headers: PRIVATE_NO_STORE },
    );
  }

  try {
    const status = await getChatQuotaStatus(user.userId, isOwner(user));
    return NextResponse.json(status, {
      status: 200,
      headers: PRIVATE_NO_STORE,
    });
  } catch (error) {
    console.error("[chat:GET]", error);
    return NextResponse.json(
      { error: "Failed to load chat quota status." },
      { status: 500, headers: PRIVATE_NO_STORE },
    );
  }
}

/**
 * POST /api/chat
 * Validates input, enforces burst + daily user + site-wide caps (skipped by
 * owner), and streams a grounded Gemini response with pre-output rollback.
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      {
        error: "Please sign in first to access JCM AI chatbot.",
        response: "Please sign in first to access JCM AI chatbot.",
      },
      { status: 401 },
    );
  }

  const parsed = chatRequestSchema.safeParse(
    await req.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 },
    );
  }

  const owner = isOwner(user);
  const question = parsed.data.message;
  const logOutcome = (outcome: ChatOutcome) => {
    if (owner) return;
    after(() => recordChatLog({ userId: user.id, question, outcome }));
  };

  if (!owner) {
    const burst = await checkLimit("chat", user.userId);
    if (!burst.allowed) {
      logOutcome("rate_limited");
      const msg = `Too many questions. Please wait ${burst.retryAfterSec}s before asking again.`;
      return NextResponse.json(
        { error: msg, response: msg, retryAfterSeconds: burst.retryAfterSec },
        { status: 429, headers: rateLimitHeaders(burst) },
      );
    }
  }

  let quota: ReserveChatQuotaResult;
  try {
    quota = await reserveChatQuota(user.userId, owner);
  } catch (error) {
    console.error("[chat] quota reservation failed", error);
    logOutcome("error");
    return NextResponse.json(
      { error: "Chat is temporarily unavailable. Please try again." },
      { status: 503 },
    );
  }

  if (!quota.allowed) {
    logOutcome("rate_limited");
    return quotaDeniedResponse(quota);
  }

  try {
    return await generateChatStream(
      parsed.data.messages,
      question,
      quota.remaining,
      quota.release,
      (streamDone) => {
        if (owner) return;
        after(async () => {
          const result = await streamDone;
          const outcome = result.ok
            ? classifyChatOutcome(result.replyText)
            : "error";
          await recordChatLog({ userId: user.id, question, outcome });
        });
      },
      () => logOutcome("error"),
    );
  } catch (error) {
    await quota.release().catch((e) => console.error("[chat] release", e));
    const restored = restoredRemaining(quota.remaining);

    if (isUpstreamQuotaError(error)) {
      console.warn("[chat] upstream quota reached", error);
      logOutcome("rate_limited");
      return NextResponse.json(
        {
          error: CHAT_RESTING_MESSAGE,
          response: CHAT_RESTING_MESSAGE,
          code: "upstream_quota",
          globalExhausted: true,
          remaining: restored,
        },
        { status: 429, headers: remainingHeader(restored) },
      );
    }

    console.error("[chat]", error);
    logOutcome("error");
    return NextResponse.json(
      {
        error: "Failed to process request. Please try again.",
        remaining: restored,
      },
      { status: 500, headers: remainingHeader(restored) },
    );
  }
}
