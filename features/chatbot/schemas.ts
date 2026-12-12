import { z } from "zod";
import {
  CHAT_MAX_ASSISTANT_MESSAGE_LENGTH,
  CHAT_MAX_HISTORY,
  CHAT_MAX_MESSAGE_LENGTH,
} from "./constants";

/**
 * Strips ASCII control characters (preserving tabs and newlines) and normalizes
 * line endings + outer whitespace on visitor chat input.
 */
export function sanitizeChatText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim();
}

const sanitizedUserText = z
  .string()
  .transform(sanitizeChatText)
  .pipe(
    z
      .string()
      .min(1, "Please type a question.")
      .max(
        CHAT_MAX_MESSAGE_LENGTH,
        `Please keep questions under ${CHAT_MAX_MESSAGE_LENGTH.toLocaleString("en-US")} characters.`,
      ),
  );

const sanitizedAssistantText = z
  .string()
  .transform(sanitizeChatText)
  .pipe(
    z
      .string()
      .min(1, "History message cannot be empty.")
      .max(
        CHAT_MAX_ASSISTANT_MESSAGE_LENGTH,
        "History message exceeds maximum length.",
      ),
  );

/** One prior turn in the conversation history sent by the client. */
export const chatHistoryMessageSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("user"),
    content: sanitizedUserText,
  }),
  z.object({
    role: z.literal("assistant"),
    content: sanitizedAssistantText,
  }),
]);

export type ChatHistoryMessage = z.infer<typeof chatHistoryMessageSchema>;

/** Incoming POST /api/chat payload. */
export const chatRequestSchema = z.object({
  message: sanitizedUserText,
  messages: z
    .array(chatHistoryMessageSchema)
    .max(
      CHAT_MAX_HISTORY,
      `Conversation history is limited to ${CHAT_MAX_HISTORY} messages.`,
    )
    .default([]),
});

export type ChatRequestInput = z.input<typeof chatRequestSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;

/** Payload for deleting a single saved chatbot question. */
export const chatLogIdSchema = z.object({
  id: z.uuid("Invalid question id."),
});
