import "server-only";
import { redis } from "@/lib/redis";
import { CHAT_DAILY_GLOBAL_LIMIT, CHAT_DAILY_USER_LIMIT } from "../constants";

const KEY_TTL_SECONDS = 2 * 24 * 60 * 60;

/** Days are counted in the owner's time zone (resets at Manila midnight). */
const manilaDayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
});

export function manilaDayKey(date: Date = new Date()): string {
  return manilaDayFormatter.format(date);
}

export function chatUserDailyKey(
  userId: string,
  day: string = manilaDayKey(),
): string {
  return `chat:daily:user:${userId}:${day}`;
}

export function chatGlobalDailyKey(day: string = manilaDayKey()): string {
  return `chat:daily:global:${day}`;
}

export interface ChatQuotaStatus {
  remaining: number | null;
  dailyLimit: number | null;
  globalExhausted: boolean;
  isOwner: boolean;
}

export type ReserveChatQuotaResult =
  | {
      allowed: true;
      isOwner: boolean;
      remaining: number | null;
      release: () => Promise<void>;
    }
  | {
      allowed: false;
      reason: "user_limit" | "global_limit";
      remaining: number;
    };

/**
 * Reads today's per-user remaining allowance and site-wide cap status without
 * consuming a slot. Owners always see unlimited status.
 */
export async function getChatQuotaStatus(
  userId: string,
  owner: boolean,
  date: Date = new Date(),
): Promise<ChatQuotaStatus> {
  if (owner) {
    return {
      remaining: null,
      dailyLimit: null,
      globalExhausted: false,
      isOwner: true,
    };
  }

  const day = manilaDayKey(date);
  const [userRaw, globalRaw] = await redis.mget<
    [number | string | null, number | string | null]
  >(chatUserDailyKey(userId, day), chatGlobalDailyKey(day));

  const userUsed = Math.max(0, Number(userRaw ?? 0) || 0);
  const globalUsed = Math.max(0, Number(globalRaw ?? 0) || 0);

  return {
    remaining: Math.max(0, CHAT_DAILY_USER_LIMIT - userUsed),
    dailyLimit: CHAT_DAILY_USER_LIMIT,
    globalExhausted: globalUsed >= CHAT_DAILY_GLOBAL_LIMIT,
    isOwner: false,
  };
}

/**
 * Atomically reserves one per-account and one site-wide daily chat slot.
 * Owners bypass both limits. Returns an idempotent `release()` rollback hook
 * for errors occurring before model output begins.
 */
export async function reserveChatQuota(
  userId: string,
  owner: boolean,
  date: Date = new Date(),
): Promise<ReserveChatQuotaResult> {
  if (owner) {
    return {
      allowed: true,
      isOwner: true,
      remaining: null,
      release: async () => {},
    };
  }

  const day = manilaDayKey(date);
  const userKey = chatUserDailyKey(userId, day);
  const globalKey = chatGlobalDailyKey(day);

  const [userUsed, , globalUsed] = await redis
    .multi()
    .incr(userKey)
    .expire(userKey, KEY_TTL_SECONDS)
    .incr(globalKey)
    .expire(globalKey, KEY_TTL_SECONDS)
    .exec<[number, number, number, number]>();

  let released = false;
  const release = async () => {
    if (released) return;
    released = true;
    await redis.multi().decr(userKey).decr(globalKey).exec();
  };

  if (userUsed > CHAT_DAILY_USER_LIMIT) {
    await release();
    return {
      allowed: false,
      reason: "user_limit",
      remaining: 0,
    };
  }

  if (globalUsed > CHAT_DAILY_GLOBAL_LIMIT) {
    await release();
    return {
      allowed: false,
      reason: "global_limit",
      remaining: Math.max(0, CHAT_DAILY_USER_LIMIT - (userUsed - 1)),
    };
  }

  return {
    allowed: true,
    isOwner: false,
    remaining: Math.max(0, CHAT_DAILY_USER_LIMIT - userUsed),
    release,
  };
}
