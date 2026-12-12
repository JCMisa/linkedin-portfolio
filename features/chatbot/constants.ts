/**
 * Zod-free chatbot constants safe to import from client components without
 * pulling zod into the browser bundle.
 */

/** Per-account daily question limit (owner bypasses). */
export const CHAT_DAILY_USER_LIMIT = 20;

/**
 * Site-wide daily question cap across all non-owner visitors, leaving headroom
 * under Google Gemini's free-tier daily quota (~500 RPD on Flash-Lite).
 */
export const CHAT_DAILY_GLOBAL_LIMIT = 400;

/** Maximum character length of a single user question. */
export const CHAT_MAX_MESSAGE_LENGTH = 1000;

/** Maximum character length of a single assistant message in chat history. */
export const CHAT_MAX_ASSISTANT_MESSAGE_LENGTH = 4000;

/** Maximum number of prior turns accepted in the request history array. */
export const CHAT_MAX_HISTORY = 10;

/**
 * Current Google Gemini free-tier Flash model.
 * `gemini-2.5-flash` was deprecated Nov 2, 2026 and routes to
 * `gemini-3.5-flash-lite` as of Dec 1, 2026.
 */
export const CHAT_MODEL = "gemini-3.5-flash-lite" as const;

/** Starter chips shown when the chatbot conversation is empty. */
export const CHAT_SUGGESTED_QUESTIONS = [
  "What projects has John built recently?",
  "What is John's main tech stack and experience?",
  "What certifications does John have?",
  "How can I view John's resume or contact him?",
] as const;

/** Fallback copy shown when the site-wide daily quota or Gemini free tier is exhausted. */
export const CHAT_RESTING_MESSAGE =
  "JCM AI is resting until tomorrow — please reach out on the [Contact page](/contact) in the meantime!";

/**
 * Outcomes recorded for visitor chatbot turns (`chat_logs.outcome`).
 * `db/schema.ts` reads this list for its CHECK constraint, so changing it
 * requires a migration.
 */
export const CHAT_OUTCOMES = [
  "answered",
  "refused",
  "rate_limited",
  "error",
] as const;
export type ChatOutcome = (typeof CHAT_OUTCOMES)[number];

export const CHAT_OUTCOME_LABELS: Record<ChatOutcome, string> = {
  answered: "Answered",
  refused: "Refused",
  rate_limited: "Rate limited",
  error: "Error",
};

export const CHAT_OUTCOME_TONE: Record<
  ChatOutcome,
  "success" | "secondary" | "primary" | "destructive"
> = {
  answered: "success",
  refused: "secondary",
  rate_limited: "primary",
  error: "destructive",
};
