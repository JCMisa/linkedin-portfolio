import { z } from "zod";
import { MAX_GRANT, USER_HEADLINE_MAX } from "./constants";

/** Positive grants calls; negative only undoes a grant. */
export const adjustCallsSchema = z.object({
  userId: z.number().int().positive(),
  delta: z
    .number()
    .int()
    .min(-MAX_GRANT)
    .max(MAX_GRANT, `Grant ${MAX_GRANT} calls at most at a time.`)
    .refine((n) => n !== 0, "Enter at least 1 call."),
});

/** Optional one-line bio shown under a member's name in comments. */
export const headlineSchema = z.object({
  headline: z
    .string()
    .trim()
    .max(
      USER_HEADLINE_MAX,
      `Headline must be ${USER_HEADLINE_MAX} characters or fewer.`,
    ),
});
export type HeadlineInput = z.infer<typeof headlineSchema>;
