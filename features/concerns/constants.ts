/** zod-free values, safe to import from client components. */

export const CONCERN_SUBJECT_MAX = 120;
export const CONCERN_MESSAGE_MIN = 20;
export const CONCERN_MESSAGE_MAX = 3000;

export const CONCERN_TOPICS = [
  { value: "project", label: "Project" },
  { value: "job", label: "Job opportunity" },
  { value: "collaboration", label: "Collaboration" },
  { value: "question", label: "Question" },
  { value: "other", label: "Other" },
] as const;
export type ConcernTopic = (typeof CONCERN_TOPICS)[number]["value"];

export type ConcernStatus = "new" | "in_progress" | "resolved";

/** How a status reads to the person who sent the message. */
export const CONCERN_STATUS_COPY: Record<ConcernStatus, string> = {
  new: "Sent",
  in_progress: "In progress",
  resolved: "Resolved",
};

export const topicLabel = (topic: ConcernTopic) =>
  CONCERN_TOPICS.find((t) => t.value === topic)?.label ?? "Other";
