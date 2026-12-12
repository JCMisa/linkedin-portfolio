import { beforeEach, describe, expect, it, vi } from "vitest";
import { CHAT_DAILY_GLOBAL_LIMIT, CHAT_DAILY_USER_LIMIT } from "../constants";

const store = new Map<string, number>();
const expiries = new Map<string, number>();

vi.mock("@/lib/redis", () => {
  const makeMulti = () => {
    const ops: Array<() => unknown> = [];
    const chain = {
      incr(key: string) {
        ops.push(() => {
          const next = (store.get(key) ?? 0) + 1;
          store.set(key, next);
          return next;
        });
        return chain;
      },
      decr(key: string) {
        ops.push(() => {
          const next = (store.get(key) ?? 0) - 1;
          store.set(key, next);
          return next;
        });
        return chain;
      },
      expire(key: string, seconds: number) {
        ops.push(() => {
          expiries.set(key, seconds);
          return 1;
        });
        return chain;
      },
      async exec<T>() {
        return ops.map((fn) => fn()) as T;
      },
    };
    return chain;
  };

  return {
    redis: {
      multi: makeMulti,
      async mget<T>(...keys: string[]) {
        return keys.map((k) => store.get(k) ?? null) as T;
      },
    },
  };
});

import {
  chatGlobalDailyKey,
  chatUserDailyKey,
  getChatQuotaStatus,
  manilaDayKey,
  reserveChatQuota,
} from "./quota";

describe("chatbot daily quotas", () => {
  beforeEach(() => {
    store.clear();
    expiries.clear();
  });

  it("computes daily keys in Asia/Manila time", () => {
    // 2026-12-10 16:30 UTC is 2026-12-11 00:30 Asia/Manila
    const date = new Date("2026-12-10T16:30:00.000Z");
    expect(manilaDayKey(date)).toBe("2026-12-11");
    expect(chatUserDailyKey("user_1", "2026-12-11")).toBe(
      "chat:daily:user:user_1:2026-12-11",
    );
    expect(chatGlobalDailyKey("2026-12-11")).toBe(
      "chat:daily:global:2026-12-11",
    );
  });

  it("bypasses all daily counters for the owner", async () => {
    const day = new Date("2026-12-10T04:00:00.000Z");
    const status = await getChatQuotaStatus("owner_1", true, day);
    expect(status).toEqual({
      remaining: null,
      dailyLimit: null,
      globalExhausted: false,
      isOwner: true,
    });

    const reserved = await reserveChatQuota("owner_1", true, day);
    expect(reserved.allowed).toBe(true);
    if (reserved.allowed) {
      expect(reserved.isOwner).toBe(true);
      expect(reserved.remaining).toBeNull();
      await reserved.release();
    }
    expect(store.size).toBe(0);
  });

  it("reserves a slot, decrements remaining, and rolls back idempotently on release", async () => {
    const day = new Date("2026-12-10T04:00:00.000Z");
    const dayStr = manilaDayKey(day);

    const reserved = await reserveChatQuota("user_1", false, day);
    expect(reserved.allowed).toBe(true);
    if (!reserved.allowed) return;

    expect(reserved.remaining).toBe(CHAT_DAILY_USER_LIMIT - 1);
    expect(store.get(chatUserDailyKey("user_1", dayStr))).toBe(1);
    expect(store.get(chatGlobalDailyKey(dayStr))).toBe(1);
    expect(expiries.get(chatUserDailyKey("user_1", dayStr))).toBe(172800);

    await reserved.release();
    await reserved.release(); // idempotent second call

    expect(store.get(chatUserDailyKey("user_1", dayStr))).toBe(0);
    expect(store.get(chatGlobalDailyKey(dayStr))).toBe(0);

    const status = await getChatQuotaStatus("user_1", false, day);
    expect(status).toEqual({
      remaining: CHAT_DAILY_USER_LIMIT,
      dailyLimit: CHAT_DAILY_USER_LIMIT,
      globalExhausted: false,
      isOwner: false,
    });
  });

  it("denies when the per-user daily allowance is reached without consuming a global slot", async () => {
    const day = new Date("2026-12-10T04:00:00.000Z");
    const dayStr = manilaDayKey(day);
    store.set(chatUserDailyKey("user_1", dayStr), CHAT_DAILY_USER_LIMIT);
    store.set(chatGlobalDailyKey(dayStr), 25);

    const result = await reserveChatQuota("user_1", false, day);
    expect(result).toEqual({
      allowed: false,
      reason: "user_limit",
      remaining: 0,
    });
    expect(store.get(chatUserDailyKey("user_1", dayStr))).toBe(
      CHAT_DAILY_USER_LIMIT,
    );
    expect(store.get(chatGlobalDailyKey(dayStr))).toBe(25);
  });

  it("denies when the site-wide daily cap is reached without consuming the user's allowance", async () => {
    const day = new Date("2026-12-10T04:00:00.000Z");
    const dayStr = manilaDayKey(day);
    store.set(chatUserDailyKey("user_1", dayStr), 3);
    store.set(chatGlobalDailyKey(dayStr), CHAT_DAILY_GLOBAL_LIMIT);

    const result = await reserveChatQuota("user_1", false, day);
    expect(result).toEqual({
      allowed: false,
      reason: "global_limit",
      remaining: CHAT_DAILY_USER_LIMIT - 3,
    });
    expect(store.get(chatUserDailyKey("user_1", dayStr))).toBe(3);
    expect(store.get(chatGlobalDailyKey(dayStr))).toBe(CHAT_DAILY_GLOBAL_LIMIT);

    const status = await getChatQuotaStatus("user_1", false, day);
    expect(status.globalExhausted).toBe(true);
    expect(status.remaining).toBe(CHAT_DAILY_USER_LIMIT - 3);
  });
});
