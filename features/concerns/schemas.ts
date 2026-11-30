import { z } from "zod";
import {
  CONCERN_MESSAGE_MAX,
  CONCERN_MESSAGE_MIN,
  CONCERN_SUBJECT_MAX,
} from "./constants";

export const submitConcernSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please enter your name.")
    .max(100, "Keep it under 100 characters."),
  email: z.email("Enter a valid email so John can reply."),
  topic: z.enum(["project", "job", "collaboration", "question", "other"], {
    error: "Pick a topic.",
  }),
  subject: z
    .string()
    .trim()
    .min(3, "Add a short subject.")
    .max(
      CONCERN_SUBJECT_MAX,
      `Keep it under ${CONCERN_SUBJECT_MAX} characters.`,
    ),
  message: z
    .string()
    .trim()
    .min(
      CONCERN_MESSAGE_MIN,
      `Please write at least ${CONCERN_MESSAGE_MIN} characters.`,
    )
    .max(
      CONCERN_MESSAGE_MAX,
      `Please keep it under ${CONCERN_MESSAGE_MAX} characters.`,
    ),
});
export type SubmitConcernInput = z.input<typeof submitConcernSchema>;

export const concernIdSchema = z.object({ id: z.uuid() });

export const updateConcernStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(["new", "in_progress", "resolved"]),
});
