import { z } from "zod";
import { MAX_GRANT } from "./constants";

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
