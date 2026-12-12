import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHAT_DAILY_USER_LIMIT,
  CHAT_RESTING_MESSAGE,
} from "@/features/chatbot/constants";

const mockGetSessionUser = vi.fn();
const mockIsOwner = vi.fn();
const mockCheckLimit = vi.fn();
const mockGetChatQuotaStatus = vi.fn();
const mockReserveChatQuota = vi.fn();
const mockGetPortfolioKnowledge = vi.fn();
const mockStreamText = vi.fn();
const mockRecordChatLog = vi.fn();
const pendingAfter: Promise<unknown>[] = [];

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    after: (fn: () => unknown) => {
      pendingAfter.push(Promise.resolve().then(fn));
    },
  };
});

vi.mock("@/features/chatbot/lib/analytics", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/chatbot/lib/analytics")>();
  return {
    classifyChatOutcome: actual.classifyChatOutcome,
    recordChatLog: (...args: unknown[]) => mockRecordChatLog(...args),
  };
});

vi.mock("@/lib/auth", () => ({
  getSessionUser: () => mockGetSessionUser(),
  isOwner: (user: unknown) => mockIsOwner(user),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkLimit: (...args: unknown[]) => mockCheckLimit(...args),
  rateLimitHeaders: (res: { retryAfterSec: number }) => ({
    "Retry-After": String(res.retryAfterSec),
  }),
}));

vi.mock("@/features/chatbot/lib/quota", () => ({
  getChatQuotaStatus: (...args: unknown[]) => mockGetChatQuotaStatus(...args),
  reserveChatQuota: (...args: unknown[]) => mockReserveChatQuota(...args),
}));

vi.mock("@/features/chatbot/lib/knowledge", () => ({
  getPortfolioKnowledge: () => mockGetPortfolioKnowledge(),
}));

vi.mock("@ai-sdk/google", () => ({
  google: (model: string) => ({ model }),
}));

vi.mock("ai", () => ({
  streamText: (opts: unknown) => mockStreamText(opts),
}));

import { GET, POST } from "./route";

function makePostReq(body: unknown) {
  return new NextRequest("http://localhost/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeFakeStream(
  parts: Array<{ type: string; text?: string; error?: unknown }>,
) {
  return {
    stream: (async function* () {
      for (const part of parts) {
        yield part;
      }
    })(),
  };
}

describe("/api/chat", () => {
  const visitor = { id: 1, userId: "user_visitor", name: "Alice" };
  const owner = { id: 2, userId: "user_owner", name: "John" };

  beforeEach(() => {
    vi.clearAllMocks();
    pendingAfter.length = 0;
    mockRecordChatLog.mockResolvedValue(undefined);
    mockGetSessionUser.mockResolvedValue(visitor);
    mockIsOwner.mockImplementation((u: { userId?: string } | null) => {
      return u?.userId === owner.userId;
    });
    mockCheckLimit.mockResolvedValue({ allowed: true, retryAfterSec: 0 });
    mockGetPortfolioKnowledge.mockResolvedValue(
      "## Profile\n- Name: John Carlo Misa",
    );
  });

  describe("GET /api/chat", () => {
    it("returns 401 with private no-store when signed out", async () => {
      mockGetSessionUser.mockResolvedValue(null);
      const res = await GET();
      expect(res.status).toBe(401);
      expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    });

    it("returns daily quota status for a signed-in visitor", async () => {
      mockGetChatQuotaStatus.mockResolvedValue({
        remaining: 17,
        dailyLimit: CHAT_DAILY_USER_LIMIT,
        globalExhausted: false,
        isOwner: false,
      });

      const res = await GET();
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("private, no-store");
      await expect(res.json()).resolves.toEqual({
        remaining: 17,
        dailyLimit: CHAT_DAILY_USER_LIMIT,
        globalExhausted: false,
        isOwner: false,
      });
    });
  });

  describe("POST /api/chat", () => {
    it("returns 401 when signed out", async () => {
      mockGetSessionUser.mockResolvedValue(null);
      const res = await POST(makePostReq({ message: "Hi" }));
      expect(res.status).toBe(401);
    });

    it("returns 400 for empty or invalid payloads", async () => {
      const res = await POST(makePostReq({ message: "   " }));
      expect(res.status).toBe(400);
      expect(mockCheckLimit).not.toHaveBeenCalled();
      expect(mockReserveChatQuota).not.toHaveBeenCalled();
    });

    it("returns 429 with Retry-After when burst limit is hit", async () => {
      mockCheckLimit.mockResolvedValue({ allowed: false, retryAfterSec: 42 });

      const res = await POST(makePostReq({ message: "What has John built?" }));
      expect(res.status).toBe(429);
      expect(res.headers.get("Retry-After")).toBe("42");
      expect(mockReserveChatQuota).not.toHaveBeenCalled();
      await Promise.all(pendingAfter);
      expect(mockRecordChatLog).toHaveBeenCalledWith({
        userId: visitor.id,
        question: "What has John built?",
        outcome: "rate_limited",
      });
    });

    it("returns 429 when the user's daily allowance is exhausted", async () => {
      mockReserveChatQuota.mockResolvedValue({
        allowed: false,
        reason: "user_limit",
        remaining: 0,
      });

      const res = await POST(makePostReq({ message: "Tell me about John" }));
      expect(res.status).toBe(429);
      expect(res.headers.get("X-Chat-Remaining")).toBe("0");
      const data = await res.json();
      expect(data.code).toBe("user_limit");
      expect(data.response).toContain("/contact");
      await Promise.all(pendingAfter);
      expect(mockRecordChatLog).toHaveBeenCalledWith({
        userId: visitor.id,
        question: "Tell me about John",
        outcome: "rate_limited",
      });
    });

    it("returns resting fallback when the site-wide daily cap is exhausted", async () => {
      mockReserveChatQuota.mockResolvedValue({
        allowed: false,
        reason: "global_limit",
        remaining: 14,
      });

      const res = await POST(makePostReq({ message: "Tell me about John" }));
      expect(res.status).toBe(429);
      expect(res.headers.get("X-Chat-Remaining")).toBe("14");
      const data = await res.json();
      expect(data.response).toBe(CHAT_RESTING_MESSAGE);
      expect(data.response).toContain("resting until tomorrow");
      expect(data.response).toContain("/contact");
    });

    it("streams response text and returns X-Chat-Remaining for a visitor", async () => {
      const release = vi.fn().mockResolvedValue(undefined);
      mockReserveChatQuota.mockResolvedValue({
        allowed: true,
        isOwner: false,
        remaining: 19,
        release,
      });
      mockStreamText.mockReturnValue(
        makeFakeStream([
          { type: "start" },
          { type: "text-delta", text: "Hey! " },
          { type: "text-delta", text: "John builds **Next.js** apps." },
          { type: "finish" },
        ]),
      );

      const res = await POST(
        makePostReq({
          message: "What does John build?",
          messages: [
            { role: "user", content: "Hi" },
            { role: "assistant", content: "Hello!" },
          ],
        }),
      );

      expect(res.status).toBe(200);
      expect(res.headers.get("X-Chat-Remaining")).toBe("19");
      expect(res.headers.get("Content-Type")).toContain("text/plain");
      await expect(res.text()).resolves.toBe(
        "Hey! John builds **Next.js** apps.",
      );
      expect(release).not.toHaveBeenCalled();
      await Promise.all(pendingAfter);
      expect(mockRecordChatLog).toHaveBeenCalledWith({
        userId: visitor.id,
        question: "What does John build?",
        outcome: "answered",
      });
      expect(mockStreamText).toHaveBeenCalledWith(
        expect.objectContaining({
          system: expect.stringContaining("## Profile"),
          messages: [
            { role: "user", content: "Hi" },
            { role: "assistant", content: "Hello!" },
            { role: "user", content: "What does John build?" },
          ],
        }),
      );
    });

    it("skips burst and daily caps for the owner", async () => {
      mockGetSessionUser.mockResolvedValue(owner);
      const release = vi.fn().mockResolvedValue(undefined);
      mockReserveChatQuota.mockResolvedValue({
        allowed: true,
        isOwner: true,
        remaining: null,
        release,
      });
      mockStreamText.mockReturnValue(
        makeFakeStream([{ type: "text-delta", text: "Owner reply" }]),
      );

      const res = await POST(makePostReq({ message: "Test question" }));
      expect(res.status).toBe(200);
      expect(mockCheckLimit).not.toHaveBeenCalled();
      expect(mockReserveChatQuota).toHaveBeenCalledWith(owner.userId, true);
      expect(res.headers.get("X-Chat-Remaining")).toBeNull();
      await expect(res.text()).resolves.toBe("Owner reply");
      await Promise.all(pendingAfter);
      expect(mockRecordChatLog).not.toHaveBeenCalled();
    });

    it("logs refused turns via after() without blocking the streamed reply", async () => {
      const release = vi.fn().mockResolvedValue(undefined);
      mockReserveChatQuota.mockResolvedValue({
        allowed: true,
        isOwner: false,
        remaining: 18,
        release,
      });
      mockStreamText.mockReturnValue(
        makeFakeStream([
          {
            type: "text-delta",
            text: "I'm strictly a John Carlo Misa expert! Ask me about his projects.",
          },
        ]),
      );

      const res = await POST(makePostReq({ message: "Solve 2+2" }));
      expect(res.status).toBe(200);
      await expect(res.text()).resolves.toContain(
        "strictly a John Carlo Misa expert",
      );
      await Promise.all(pendingAfter);
      expect(mockRecordChatLog).toHaveBeenCalledWith({
        userId: visitor.id,
        question: "Solve 2+2",
        outcome: "refused",
      });
    });

    it("rolls back the reserved slot when the model errors before output", async () => {
      const release = vi.fn().mockResolvedValue(undefined);
      mockReserveChatQuota.mockResolvedValue({
        allowed: true,
        isOwner: false,
        remaining: 15,
        release,
      });
      mockStreamText.mockReturnValue(
        makeFakeStream([{ type: "error", error: new Error("Model failed") }]),
      );

      const res = await POST(makePostReq({ message: "Test error" }));
      expect(res.status).toBe(500);
      expect(release).toHaveBeenCalledTimes(1);
      expect(res.headers.get("X-Chat-Remaining")).toBe("16");
      await Promise.all(pendingAfter);
      expect(mockRecordChatLog).toHaveBeenCalledWith({
        userId: visitor.id,
        question: "Test error",
        outcome: "error",
      });
    });

    it("rolls back and returns resting fallback on upstream 429 quota error", async () => {
      const release = vi.fn().mockResolvedValue(undefined);
      mockReserveChatQuota.mockResolvedValue({
        allowed: true,
        isOwner: false,
        remaining: 15,
        release,
      });
      mockStreamText.mockReturnValue(
        makeFakeStream([
          {
            type: "error",
            error: { statusCode: 429, message: "RESOURCE_EXHAUSTED" },
          },
        ]),
      );

      const res = await POST(makePostReq({ message: "Test upstream 429" }));
      expect(res.status).toBe(429);
      expect(release).toHaveBeenCalledTimes(1);
      expect(res.headers.get("X-Chat-Remaining")).toBe("16");
      const data = await res.json();
      expect(data.response).toBe(CHAT_RESTING_MESSAGE);
      expect(data.globalExhausted).toBe(true);
      await Promise.all(pendingAfter);
      expect(mockRecordChatLog).toHaveBeenCalledWith({
        userId: visitor.id,
        question: "Test upstream 429",
        outcome: "rate_limited",
      });
    });
  });
});
