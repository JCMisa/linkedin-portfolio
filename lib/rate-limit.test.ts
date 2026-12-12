import { beforeEach, describe, expect, it, vi } from "vitest";
import { ActionError } from "@/lib/errors";

const mockLimit = vi.fn();

vi.mock("@/lib/redis", () => ({ redis: {} }));

vi.mock("@upstash/ratelimit", () => {
  class MockRatelimit {
    static slidingWindow = vi.fn(() => "sliding-window");
    limit = (...args: unknown[]) => mockLimit(...args);
  }
  return { Ratelimit: MockRatelimit };
});

const { checkLimit, enforceLimit, rateLimitHeaders } =
  await import("./rate-limit");

beforeEach(() => {
  mockLimit.mockReset();
});

describe("checkLimit", () => {
  it("returns allowed with zero retryAfter when under limit", async () => {
    mockLimit.mockResolvedValueOnce({
      success: true,
      reset: Date.now() + 5000,
    });
    await expect(checkLimit("chat", "user-1")).resolves.toEqual({
      allowed: true,
      retryAfterSec: 0,
    });
    expect(mockLimit).toHaveBeenCalledWith("user-1");
  });

  it("computes positive retryAfterSec when blocked", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockLimit.mockResolvedValueOnce({
      success: false,
      reset: Date.now() + 25_000,
    });
    const res = await checkLimit("comment", "user-2");
    expect(res.allowed).toBe(false);
    expect(res.retryAfterSec).toBeGreaterThanOrEqual(24);
    expect(res.retryAfterSec).toBeLessThanOrEqual(26);
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("logs warning on Redis timeout and fails open on error", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockLimit.mockResolvedValueOnce({
      success: true,
      reset: Date.now(),
      reason: "timeout",
    });
    await expect(checkLimit("share", "visitor-1")).resolves.toEqual({
      allowed: true,
      retryAfterSec: 0,
    });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockLimit.mockRejectedValueOnce(new Error("Redis connection refused"));
    await expect(checkLimit("chat", "user-3")).resolves.toEqual({
      allowed: true,
      retryAfterSec: 0,
    });
    expect(errSpy).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });
});

describe("enforceLimit", () => {
  it("resolves when allowed and throws formatted ActionError when blocked", async () => {
    mockLimit.mockResolvedValueOnce({ success: true, reset: Date.now() });
    await expect(
      enforceLimit("like", "user-1", "reacting"),
    ).resolves.toBeUndefined();

    mockLimit.mockResolvedValueOnce({
      success: false,
      reset: Date.now() + 45_000,
    });
    await expect(
      enforceLimit("like", "user-1", "reacting"),
    ).rejects.toThrowError(ActionError);

    mockLimit.mockResolvedValueOnce({
      success: false,
      reset: Date.now() + 125_000,
    });
    await expect(
      enforceLimit("comment", "user-1", "commenting"),
    ).rejects.toThrow(/min and try again\.$/);
  });
});

describe("rateLimitHeaders", () => {
  it("formats Retry-After header from retryAfterSec", () => {
    expect(rateLimitHeaders({ allowed: false, retryAfterSec: 42 })).toEqual({
      "Retry-After": "42",
    });
  });
});
