/** zod-free values, safe to import from client components. */

export const FEEDBACK_MESSAGE_MIN = 20;
export const FEEDBACK_MESSAGE_MAX = 600;
export const FEEDBACK_HEADLINE_MAX = 80;

export type FeedbackStatus = "pending" | "approved" | "rejected";

/** What the author sees about their own entry. */
export const FEEDBACK_STATUS_COPY: Record<
  FeedbackStatus,
  { label: string; description: string }
> = {
  pending: {
    label: "Pending review",
    description: "John will review it soon. It isn't public yet.",
  },
  approved: {
    label: "Published",
    description: "It's visible in the feedback section of the profile.",
  },
  rejected: {
    label: "Not published",
    description:
      "It wasn't approved for the profile. You can edit it to submit again.",
  },
};
