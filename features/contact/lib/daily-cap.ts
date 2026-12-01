import "server-only";
import { redis } from "@/lib/redis";
import { VOICE_CALL_DAILY_LIMIT } from "../constants";

/*
 * Site-wide ceiling on voice calls per day, whatever accounts they come from,
 * so new sign-ups can't run up the Vapi bill. Unlike the rate limits, it
 * fails closed: if Redis is unreachable these throw and no call is made.
 */

/** Days are counted in the owner's time zone (resets at Manila midnight). */
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" });
const keyFor = (date: Date) => `voice:daily:${today.format(date)}`;
const KEY_TTL_SECONDS = 2 * 24 * 60 * 60;

/**
 * Takes one of today's slots. Returns a function that gives it back (if the
 * call couldn't be created), or null when today's calls are used up.
 */
export async function reserveDailyCall() {
  const key = keyFor(new Date());
  const [used] = await redis
    .multi()
    .incr(key)
    .expire(key, KEY_TTL_SECONDS)
    .exec<[number, number]>();

  // The same key even if midnight passes before the slot is given back
  const release = async () => {
    await redis.decr(key);
  };

  if (used > VOICE_CALL_DAILY_LIMIT) {
    await release();
    return null;
  }
  return release;
}
