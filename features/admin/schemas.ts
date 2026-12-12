import { z } from "zod";
import { CHAT_OUTCOMES } from "@/features/chatbot/constants";
import {
  ACTIVITY_FILTERS,
  ACTIVITY_KINDS,
  CHATBOT_OUTCOME_FILTERS,
  FEEDBACK_TABS,
  type ActivityFilter,
  type ChatbotOutcomeFilter,
  INBOX_STATUS_TABS,
  INBOX_TYPES,
  MEMBER_FILTERS,
  MEMBER_TABS,
  type FeedbackTabStatus,
  type InboxStatusFilter,
  type InboxType,
  type MemberFilter,
  type MemberTab,
} from "./constants";

/*
 * Query strings of the owner-only /api/admin/* list routes (the batches
 * after each admin page's first one). Cursors are "<timestamp>|<key>" with
 * microsecond precision; anything else is rejected.
 */

const TIME = String.raw`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}`;
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const cursor = (key: string) =>
  z.string().regex(new RegExp(`^${TIME}\\|${key}$`, "i"), "Invalid cursor");
const search = z.string().trim().max(100).default("");

export const adminMembersQuerySchema = z.object({
  q: search,
  filter: z
    .enum(
      MEMBER_FILTERS.map((f) => f.value) as [MemberFilter, ...MemberFilter[]],
    )
    .default("all"),
  cursor: cursor(String.raw`\d{1,10}`),
});

export const adminCommentsQuerySchema = z.object({
  q: search,
  cursor: cursor(UUID),
});

export const adminHiddenCommentsQuerySchema = z.object({
  cursor: cursor(UUID),
});

export const adminInboxQuerySchema = z.object({
  status: z
    .enum(
      INBOX_STATUS_TABS.map((t) => t.value) as [
        InboxStatusFilter,
        ...InboxStatusFilter[],
      ],
    )
    .default("all"),
  type: z
    .enum(INBOX_TYPES.map((t) => t.value) as [InboxType, ...InboxType[]])
    .default("all"),
  cursor: cursor(`(message|voice)\\|${UUID}`),
});

export const adminActivityQuerySchema = z.object({
  kind: z
    .enum(
      ACTIVITY_FILTERS.map((f) => f.value) as [
        ActivityFilter,
        ...ActivityFilter[],
      ],
    )
    .default("all"),
  // "<time>|<kind>|<id>": a member's id is a number, the rest uuids
  cursor: cursor(`(${ACTIVITY_KINDS.join("|")})\\|(\\d{1,10}|${UUID})`),
});

export const adminFeedbackQuerySchema = z.object({
  status: z
    .enum(
      FEEDBACK_TABS.map((t) => t.status) as [
        FeedbackTabStatus,
        ...FeedbackTabStatus[],
      ],
    )
    .default("pending"),
  cursor: cursor(UUID),
});

const positiveInt = z.union([
  z.number().int().positive().max(2_147_483_647),
  z
    .string()
    .regex(/^[1-9]\d{0,9}$/, "Invalid user id")
    .transform(Number)
    .refine((n) => n <= 2_147_483_647, "Invalid user id"),
]);

export const adminMemberActivityQuerySchema = z.object({
  userId: positiveInt,
  tab: z
    .enum(MEMBER_TABS.map((t) => t.value) as [MemberTab, ...MemberTab[]])
    .default("comments"),
  cursor: cursor(UUID),
});

export const adminChatbotQuerySchema = z.object({
  outcome: z
    .enum(
      CHATBOT_OUTCOME_FILTERS.map((f) => f.value) as [
        ChatbotOutcomeFilter,
        ...ChatbotOutcomeFilter[],
      ],
    )
    .default("all"),
  cursor: cursor(UUID),
});

export type ChatOutcomeList = typeof CHAT_OUTCOMES;
