/** zod-free values, safe to import from client components. */

import {
  CHAT_OUTCOME_LABELS,
  CHAT_OUTCOMES,
  type ChatOutcome,
} from "@/features/chatbot/constants";
import { CONCERN_TOPICS } from "@/features/concerns/constants";

/** Days are counted in the owner's local time. */
export const ADMIN_TIME_ZONE = "Asia/Manila";

/** Extracts the first scalar value from a Next.js query/search param. */
export function firstParam(value: unknown): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw : undefined;
}

export const ADMIN_RANGES = [7, 30, 90] as const;
export type AdminRange = (typeof ADMIN_RANGES)[number];
export const DEFAULT_ADMIN_RANGE: AdminRange = 30;

/** `?range=` → a supported window (anything else falls back to 30 days). */
export function parseAdminRange(value: unknown): AdminRange {
  const n = Number(firstParam(value));
  return (ADMIN_RANGES as readonly number[]).includes(n)
    ? (n as AdminRange)
    : DEFAULT_ADMIN_RANGE;
}

export const METRICS = [
  { key: "members", label: "New members", unit: "members" },
  { key: "reactions", label: "Reactions", unit: "reactions" },
  { key: "comments", label: "Comments", unit: "comments" },
  { key: "shares", label: "Shares", unit: "shares" },
  { key: "messages", label: "Messages", unit: "messages" },
  { key: "views", label: "Resume views", unit: "views" },
  { key: "downloads", label: "Resume downloads", unit: "downloads" },
] as const;
export type MetricKey = (typeof METRICS)[number]["key"];

/** Sections of /admin. */
export const ADMIN_SECTIONS = [
  { href: "/admin", label: "Overview", icon: "overview" },
  { href: "/admin/activity", label: "Activity", icon: "activity" },
  { href: "/admin/posts", label: "Posts", icon: "posts" },
  { href: "/admin/profile", label: "Profile", icon: "profile" },
  { href: "/admin/feedback", label: "Feedback", icon: "feedback" },
  { href: "/admin/inbox", label: "Inbox", icon: "inbox" },
  { href: "/admin/chatbot", label: "Chatbot", icon: "chatbot" },
  { href: "/admin/users", label: "Users", icon: "users" },
] as const;
export type AdminSectionIcon = (typeof ADMIN_SECTIONS)[number]["icon"];

/** Tabs inside /admin/profile (`?tab=`). */
export const PROFILE_TABS = [
  { value: "basic", label: "Basic info" },
  { value: "experience", label: "Experience & skills" },
  { value: "credentials", label: "Certificates & resumes" },
] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number]["value"];
export const DEFAULT_PROFILE_TAB: ProfileTab = "basic";

/** `?tab=` → a supported profile CMS tab (defaults to basic). */
export function parseProfileTab(value: unknown): ProfileTab {
  const v = firstParam(value);
  return PROFILE_TABS.some((t) => t.value === v)
    ? (v as ProfileTab)
    : DEFAULT_PROFILE_TAB;
}

/** /admin/profile for a tab (the default tab leaves out `?tab=`). */
export const profileTabHref = (tab: ProfileTab) =>
  adminHref("/admin/profile", {
    tab: tab === DEFAULT_PROFILE_TAB ? null : tab,
  });

/** A URL with only the params that differ from their defaults. */
export function adminHref(
  path: string,
  params: Record<string, string | number | null | undefined>,
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "") {
      query.set(key, String(value));
    }
  }
  const qs = query.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Range as a query value: the default (30 days) is left out. */
export const rangeParam = (range: AdminRange) =>
  range === DEFAULT_ADMIN_RANGE ? null : range;

/* Posts: how each project performs */

/** Sort orders of /admin/posts: the window's total first. */
export const POST_SORTS = [
  { value: "engagement", label: "Total" },
  { value: "impressions", label: "Impressions" },
  { value: "reactions", label: "Reactions" },
  { value: "comments", label: "Comments" },
  { value: "replies", label: "Replies" },
  { value: "shares", label: "Shares" },
  { value: "allTime", label: "All time" },
  { value: "recent", label: "Latest" },
] as const;
export type PostSort = (typeof POST_SORTS)[number]["value"];
export const DEFAULT_POST_SORT: PostSort = "engagement";

/** `?sort=` → a supported order (anything else falls back to the total). */
export function parsePostSort(value: unknown): PostSort {
  const v = firstParam(value);
  return POST_SORTS.some((s) => s.value === v)
    ? (v as PostSort)
    : DEFAULT_POST_SORT;
}

/** /admin/posts for a range and order (defaults are left out). */
export const postsHref = (range: AdminRange, sort: PostSort) =>
  adminHref("/admin/posts", {
    range: rangeParam(range),
    sort: sort === DEFAULT_POST_SORT ? null : sort,
  });

/** The two views of /admin/posts (`?view=`). */
export const POSTS_VIEWS = [
  { value: "posts", label: "Posts" },
  { value: "hidden", label: "Hidden comments" },
] as const;
export type PostsView = (typeof POSTS_VIEWS)[number]["value"];

export const parsePostsView = (value: unknown): PostsView =>
  firstParam(value) === "hidden" ? "hidden" : "posts";

/** /admin/posts for a view (the posts view is the default). */
export const postsViewHref = (view: PostsView) =>
  adminHref("/admin/posts", { view: view === "posts" ? null : view });

/** A post's analytics page for a range (the default range is left out). */
export const postHref = (projectId: string, range?: AdminRange) =>
  adminHref(`/admin/posts/${projectId}`, {
    range: range ? rangeParam(range) : null,
  });

/** /admin/feedback tabs, in review order. */
export const FEEDBACK_TABS = [
  { status: "pending", label: "Pending" },
  { status: "approved", label: "Published" },
  { status: "rejected", label: "Rejected" },
] as const;
export type FeedbackTabStatus = (typeof FEEDBACK_TABS)[number]["status"];

/** `?status=` → a tab (defaults to pending). */
export function parseFeedbackTab(value: unknown): FeedbackTabStatus {
  const v = firstParam(value);
  return FEEDBACK_TABS.some((t) => t.status === v)
    ? (v as FeedbackTabStatus)
    : "pending";
}

/* Inbox: contact-form messages and voice-call inquiries in one list */

export const INBOX_STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
] as const;
export type InboxStatusFilter = (typeof INBOX_STATUS_TABS)[number]["value"];

/** Where an item came from, or a contact-form topic. */
export const INBOX_TYPES = [
  { value: "all", label: "Everything" },
  { value: "form", label: "Contact form" },
  { value: "voice", label: "Voice calls" },
  ...CONCERN_TOPICS,
] as const;
export type InboxType = (typeof INBOX_TYPES)[number]["value"];

export type InboxSource = "message" | "voice";
export type InboxItemRef = { source: InboxSource; id: string };
export type InboxParams = {
  status: InboxStatusFilter;
  type: InboxType;
  item: InboxItemRef | null;
};

const ITEM_PATTERN =
  /^(message|voice)-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** `?status=&type=&item=` → safe values (unknown ones fall back). */
export function parseInboxParams(
  params: Record<string, string | string[] | undefined>,
): InboxParams {
  const status = firstParam(params.status);
  const type = firstParam(params.type);
  const match = firstParam(params.item)?.match(ITEM_PATTERN);
  return {
    status: INBOX_STATUS_TABS.some((t) => t.value === status)
      ? (status as InboxStatusFilter)
      : "all",
    type: INBOX_TYPES.some((t) => t.value === type)
      ? (type as InboxType)
      : "all",
    item: match ? { source: match[1] as InboxSource, id: match[2] } : null,
  };
}

/** URL for a filter/selection combination (defaults are left out). */
export function inboxHref({ status, type, item }: Partial<InboxParams>) {
  const query = new URLSearchParams();
  if (status && status !== "all") query.set("status", status);
  if (type && type !== "all") query.set("type", type);
  if (item) query.set("item", `${item.source}-${item.id}`);
  const qs = query.toString();
  return qs ? `/admin/inbox?${qs}` : "/admin/inbox";
}

/* Activity: everything visitors did, newest first */

/** One row of the activity feed comes from one of these. */
export const ACTIVITY_KINDS = [
  "member",
  "reaction",
  "comment",
  "reply",
  "share",
  "message",
  "voice",
  "feedback",
] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

/** Filter pills of /admin/activity (`?kind=`) and the kinds each shows. */
export const ACTIVITY_FILTERS = [
  { value: "all", label: "All", kinds: ACTIVITY_KINDS },
  { value: "reactions", label: "Reactions", kinds: ["reaction"] },
  { value: "comments", label: "Comments", kinds: ["comment", "reply"] },
  { value: "shares", label: "Shares", kinds: ["share"] },
  { value: "messages", label: "Messages", kinds: ["message", "voice"] },
  { value: "feedback", label: "Feedback", kinds: ["feedback"] },
  { value: "members", label: "Members", kinds: ["member"] },
] as const satisfies readonly {
  value: string;
  label: string;
  kinds: readonly ActivityKind[];
}[];
export type ActivityFilter = (typeof ACTIVITY_FILTERS)[number]["value"];

/** `?kind=` → a filter (anything else shows everything). */
export function parseActivityFilter(value: unknown): ActivityFilter {
  const v = firstParam(value);
  return ACTIVITY_FILTERS.some((f) => f.value === v)
    ? (v as ActivityFilter)
    : "all";
}

export const activityKinds = (filter: ActivityFilter): ActivityKind[] => [
  ...ACTIVITY_FILTERS.find((f) => f.value === filter)!.kinds,
];

/** /admin/activity for a filter (all is the default). */
export const activityHref = (filter: ActivityFilter) =>
  adminHref("/admin/activity", { kind: filter === "all" ? null : filter });

/* Users: members and their comments */

export const USER_VIEWS = [
  { value: "members", label: "Members" },
  { value: "comments", label: "Comments" },
] as const;
export type UserView = (typeof USER_VIEWS)[number]["value"];

export const MEMBER_FILTERS = [
  { value: "all", label: "All members" },
  { value: "out", label: "Out of calls" },
] as const;
export type MemberFilter = (typeof MEMBER_FILTERS)[number]["value"];

export type UsersParams = { view: UserView; filter: MemberFilter; q: string };

/** `?view=&filter=&q=` → safe values (unknown ones fall back). */
export function parseUsersParams(
  params: Record<string, string | string[] | undefined>,
): UsersParams {
  return {
    view: firstParam(params.view) === "comments" ? "comments" : "members",
    filter: firstParam(params.filter) === "out" ? "out" : "all",
    q: (firstParam(params.q) ?? "").trim().slice(0, 100),
  };
}

/** URL for a view/filter/search combination (defaults are left out). */
export function usersHref({ view, filter, q }: Partial<UsersParams>) {
  const query = new URLSearchParams();
  if (view && view !== "members") query.set("view", view);
  if (filter && filter !== "all") query.set("filter", filter);
  if (q) query.set("q", q);
  const qs = query.toString();
  return qs ? `/admin/users?${qs}` : "/admin/users";
}

/* Member profile: /admin/users/[id] */

export const MEMBER_TABS = [
  { value: "comments", label: "Comments" },
  { value: "reactions", label: "Reactions" },
  { value: "shares", label: "Shares" },
] as const;
export type MemberTab = (typeof MEMBER_TABS)[number]["value"];
export const DEFAULT_MEMBER_TAB: MemberTab = "comments";

/** `?tab=` → a member profile tab (anything else falls back to comments). */
export function parseMemberTab(value: unknown): MemberTab {
  const v = firstParam(value);
  return MEMBER_TABS.some((t) => t.value === v)
    ? (v as MemberTab)
    : DEFAULT_MEMBER_TAB;
}

/** `/admin/users/[id]` for a tab (the comments tab is the default). */
export const memberHref = (userId: number, tab?: MemberTab) =>
  adminHref(`/admin/users/${userId}`, {
    tab: tab && tab !== DEFAULT_MEMBER_TAB ? tab : null,
  });

/* Chatbot analytics: /admin/chatbot */

export const CHATBOT_OUTCOME_FILTERS = [
  { value: "all", label: "All" },
  ...CHAT_OUTCOMES.map((value) => ({
    value,
    label: CHAT_OUTCOME_LABELS[value],
  })),
] as const satisfies readonly {
  value: "all" | ChatOutcome;
  label: string;
}[];
export type ChatbotOutcomeFilter =
  (typeof CHATBOT_OUTCOME_FILTERS)[number]["value"];

/** `?outcome=` → a supported filter (anything else falls back to "all"). */
export function parseChatbotOutcome(value: unknown): ChatbotOutcomeFilter {
  const v = firstParam(value);
  return CHATBOT_OUTCOME_FILTERS.some((f) => f.value === v)
    ? (v as ChatbotOutcomeFilter)
    : "all";
}

/** /admin/chatbot for a range and outcome filter (defaults are left out). */
export const chatbotHref = (
  range: AdminRange,
  outcome: ChatbotOutcomeFilter = "all",
) =>
  adminHref("/admin/chatbot", {
    range: rangeParam(range),
    outcome: outcome === "all" ? null : outcome,
  });
