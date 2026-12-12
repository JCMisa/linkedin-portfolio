import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { ActionError } from "@/lib/errors";
import { redis } from "@/lib/redis";

/**
 * Per-user rate limits shared by every serverless instance (Upstash Redis,
 * same region as the functions and Neon: ap-southeast-1).
 *
 * Instances live at module scope so each one keeps an in-memory "ephemeral
 * cache" of users who are already blocked, which skips the Redis round trip
 * for repeat attempts until their window resets.
 */
// If Redis doesn't answer within this time, the request is allowed (logged).
const REDIS_TIMEOUT_MS = 1000;

const limiters = {
  /** AI chatbot: 5 questions per sliding 5 minutes. */
  chat: new Ratelimit({
    redis,
    prefix: "rl:chat",
    limiter: Ratelimit.slidingWindow(5, "5 m"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /**
   * Starting voice calls. Credits cap the total; this stops a burst of call
   * creations (each one is billed by Vapi) from one account.
   */
  voiceCall: new Ratelimit({
    redis,
    prefix: "rl:voice-call",
    limiter: Ratelimit.slidingWindow(3, "10 m"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /**
   * Turning a finished call's transcript into an inquiry (one Gemini call
   * each). A one-time call ticket already limits it to one per call.
   */
  inquiry: new Ratelimit({
    redis,
    prefix: "rl:inquiry",
    limiter: Ratelimit.slidingWindow(3, "10 m"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /** Posting comments: generous for real discussion, stops spam bursts. */
  comment: new Ratelimit({
    redis,
    prefix: "rl:comment",
    limiter: Ratelimit.slidingWindow(10, "10 m"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /** Editing a member headline shown under their name in comments. */
  headline: new Ratelimit({
    redis,
    prefix: "rl:headline",
    limiter: Ratelimit.slidingWindow(10, "10 m"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /** Contact-form messages (each one also emails the owner). */
  concern: new Ratelimit({
    redis,
    prefix: "rl:concern",
    limiter: Ratelimit.slidingWindow(3, "1 h"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /** Submitting/editing feedback. */
  feedback: new Ratelimit({
    redis,
    prefix: "rl:feedback",
    limiter: Ratelimit.slidingWindow(5, "1 h"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /**
   * Resume view/download counting, keyed by action + resume + hashed IP: at
   * most one counted event per visitor per resume per hour (opening the
   * resume itself is never blocked).
   */
  resumeEvent: new Ratelimit({
    redis,
    prefix: "rl:resume",
    limiter: Ratelimit.slidingWindow(1, "1 h"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /** Like/unlike toggles: stops scripted toggling, invisible to people. */
  like: new Ratelimit({
    redis,
    prefix: "rl:like",
    limiter: Ratelimit.slidingWindow(30, "1 m"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /** Comment image uploads (each one is stored in Cloudinary). */
  commentUpload: new Ratelimit({
    redis,
    prefix: "rl:comment-upload",
    limiter: Ratelimit.slidingWindow(10, "1 h"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /**
   * GIF searches. Results are cached, but a GIPHY key starts with a small
   * hourly quota shared by everyone.
   */
  gif: new Ratelimit({
    redis,
    prefix: "rl:gif",
    limiter: Ratelimit.slidingWindow(30, "1 m"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /** Notification read markers: prevents unbounded per-user row inserts. */
  notificationRead: new Ratelimit({
    redis,
    prefix: "rl:notif-read",
    limiter: Ratelimit.slidingWindow(60, "1 m"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /**
   * Project impression counting, keyed by project + hashed IP: at most one
   * counted view per visitor per project per hour.
   */
  postView: new Ratelimit({
    redis,
    prefix: "rl:post-view",
    limiter: Ratelimit.slidingWindow(1, "1 h"),
    timeout: REDIS_TIMEOUT_MS,
  }),
  /**
   * Counting shares, keyed by hashed IP (visitors needn't be signed in).
   * Over the limit, the share still happens; it just isn't counted.
   */
  share: new Ratelimit({
    redis,
    prefix: "rl:share",
    limiter: Ratelimit.slidingWindow(10, "10 m"),
    timeout: REDIS_TIMEOUT_MS,
  }),
};

export type RateLimitName = keyof typeof limiters;

export interface RateLimitResult {
  allowed: boolean;
  /** Seconds until the next request is allowed (0 when allowed). */
  retryAfterSec: number;
}

/**
 * Counts one request for `identifier` (use the user id) against `name`.
 * Fails open: if Redis is unreachable the request is allowed and the error is
 * logged, so a store outage never takes the feature down.
 */
export async function checkLimit(
  name: RateLimitName,
  identifier: string,
): Promise<RateLimitResult> {
  try {
    const { success, reset, reason } = await limiters[name].limit(identifier);
    if (reason === "timeout") {
      console.warn(`[rate-limit:${name}] Redis timed out; request allowed`);
    }
    return {
      allowed: success,
      retryAfterSec: success
        ? 0
        : Math.max(1, Math.ceil((reset - Date.now()) / 1000)),
    };
  } catch (error) {
    console.error(`[rate-limit:${name}] check failed; request allowed`, error);
    return { allowed: true, retryAfterSec: 0 };
  }
}

/**
 * For server actions: throws an ActionError (shown to the user) when the
 * limit is hit. Key by the user's Clerk id (`user.userId`).
 */
export async function enforceLimit(
  name: RateLimitName,
  identifier: string,
  what: string,
) {
  const result = await checkLimit(name, identifier);
  if (!result.allowed) {
    throw new ActionError(
      `You're ${what} too quickly. Please wait ${formatWait(result.retryAfterSec)} and try again.`,
    );
  }
}

function formatWait(seconds: number) {
  return seconds < 60 ? `${seconds}s` : `${Math.ceil(seconds / 60)} min`;
}

/** Standard 429 headers so clients and proxies know when to retry. */
export function rateLimitHeaders(result: RateLimitResult) {
  return { "Retry-After": String(result.retryAfterSec) };
}
