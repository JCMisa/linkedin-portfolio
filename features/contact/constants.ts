/** zod-free values, safe to import from client components. */

/** Hard limit per voice call, enforced by Vapi on the server-created call. */
export const VOICE_CALL_MAX_SECONDS = 90;
/** When the call screen warns that time is almost up. */
export const VOICE_CALL_WARN_SECONDS = 20;
/** Calls every new account starts with (users.remainingContactReq default). */
export const VOICE_CALLS_PER_ACCOUNT = 3;
/** Calls per day across all visitors (the owner's own test calls excluded). */
export const VOICE_CALL_DAILY_LIMIT = 10;

/** 90 → "90 seconds", 180 → "3 minutes" (for copy that names the limit). */
export function formatCallLimit(seconds: number) {
  if (seconds % 60 !== 0) return `${seconds} seconds`;
  const minutes = seconds / 60;
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}
