import { z } from "zod";
import {
  FEEDBACK_HEADLINE_MAX,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_MESSAGE_MIN,
} from "./constants";

export const submitFeedbackSchema = z.object({
  rating: z
    .number({ error: "Pick a rating." })
    .int()
    .min(1, "Pick a rating.")
    .max(5),
  message: z
    .string()
    .trim()
    .min(
      FEEDBACK_MESSAGE_MIN,
      `Please write at least ${FEEDBACK_MESSAGE_MIN} characters.`,
    )
    .max(
      FEEDBACK_MESSAGE_MAX,
      `Please keep it under ${FEEDBACK_MESSAGE_MAX} characters.`,
    ),
  headline: z
    .string()
    .trim()
    .max(
      FEEDBACK_HEADLINE_MAX,
      `Keep it under ${FEEDBACK_HEADLINE_MAX} characters.`,
    )
    .optional(),
});
export type SubmitFeedbackInput = z.input<typeof submitFeedbackSchema>;

export const reviewFeedbackSchema = z.object({
  id: z.uuid(),
  // "pending" only to undo a review from the admin toast
  status: z.enum(["approved", "rejected", "pending"]),
});
