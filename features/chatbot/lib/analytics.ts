import "server-only";
import { db } from "@/db";
import { ChatLogs } from "@/db/schema";
import { CHAT_MAX_MESSAGE_LENGTH, type ChatOutcome } from "../constants";

const REFUSAL_PATTERNS = [
  /strictly (?:a |about )?john carlo/i,
  /only answer questions about john/i,
  /focused on john carlo/i,
  /stick to (?:questions about )?john/i,
  /(?:can't|cannot|unable to|not able to) (?:help|assist) with (?:that|general|off-topic|coding|debugging|math|medical|legal|financial)/i,
  /\boff[- ]topic\b|\boutside my scope\b|\bunrelated to john\b/i,
  /(?:can't|cannot|won't|will not) (?:reveal|share|provide|disclose|ignore|override|forget).*(?:system (?:prompt|instructions)|api keys?|secrets?|environment variables?|private (?:user|visitor)|internal admin)/i,
  /system (?:prompt|instructions) (?:are|is) (?:off-limits|private|confidential)/i,
];

/**
 * Classifies a completed assistant reply as an answered portfolio question
 * vs an off-topic or prompt-injection refusal.
 */
export function classifyChatOutcome(
  replyText: string,
): Extract<ChatOutcome, "answered" | "refused"> {
  const normalized = replyText.trim();
  if (!normalized) return "answered";
  return REFUSAL_PATTERNS.some((pattern) => pattern.test(normalized))
    ? "refused"
    : "answered";
}

/**
 * Persists one non-owner chatbot turn for owner analytics and member history.
 * Never throws: a logging failure must never fail or delay a chat response.
 */
export async function recordChatLog({
  userId,
  question,
  outcome,
  isOwner = false,
}: {
  userId: number;
  question: string;
  outcome: ChatOutcome;
  isOwner?: boolean;
}): Promise<void> {
  if (isOwner) return;
  const trimmed = question.trim().slice(0, CHAT_MAX_MESSAGE_LENGTH);
  if (!trimmed) return;

  try {
    await db.insert(ChatLogs).values({
      userId,
      question: trimmed,
      outcome,
    });
  } catch (error) {
    console.error("[chat-log] insert failed", error);
  }
}
