/** zod-free values, safe to import from client components. */

/** Days are counted in the owner's local time. */
export const ADMIN_TIME_ZONE = "Asia/Manila";

export const ADMIN_RANGES = [7, 30, 90] as const;
export type AdminRange = (typeof ADMIN_RANGES)[number];
export const DEFAULT_ADMIN_RANGE: AdminRange = 30;

/** `?range=` → a supported window (anything else falls back to 30 days). */
export function parseAdminRange(value: unknown): AdminRange {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return (ADMIN_RANGES as readonly number[]).includes(n)
    ? (n as AdminRange)
    : DEFAULT_ADMIN_RANGE;
}

export const METRICS = [
  { key: "members", label: "New members", unit: "members" },
  { key: "likes", label: "Likes", unit: "likes" },
  { key: "comments", label: "Comments", unit: "comments" },
  { key: "messages", label: "Messages", unit: "messages" },
  { key: "views", label: "Resume views", unit: "views" },
  { key: "downloads", label: "Resume downloads", unit: "downloads" },
] as const;
export type MetricKey = (typeof METRICS)[number]["key"];

/** Sections of /admin. `ready: false` ones show as "Soon" until built. */
export const ADMIN_SECTIONS = [
  { href: "/admin", label: "Overview", icon: "overview", ready: true },
  {
    href: "/admin/feedback",
    label: "Feedback",
    icon: "feedback",
    ready: true,
  },
  { href: "/admin/inbox", label: "Inbox", icon: "inbox", ready: false },
  { href: "/admin/users", label: "Users", icon: "users", ready: false },
] as const;
export type AdminSectionIcon = (typeof ADMIN_SECTIONS)[number]["icon"];

/** /admin/feedback tabs, in review order. */
export const FEEDBACK_TABS = [
  { status: "pending", label: "Pending" },
  { status: "approved", label: "Published" },
  { status: "rejected", label: "Rejected" },
] as const;
export type FeedbackTabStatus = (typeof FEEDBACK_TABS)[number]["status"];

/** `?status=` → a tab (defaults to pending). */
export function parseFeedbackTab(value: unknown): FeedbackTabStatus {
  const v = Array.isArray(value) ? value[0] : value;
  return FEEDBACK_TABS.some((t) => t.status === v)
    ? (v as FeedbackTabStatus)
    : "pending";
}
