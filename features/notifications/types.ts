import type { ActivityKind } from "@/features/admin/constants";

/** One row of the bell, as GET /api/notifications sends it. */
export type Notification = {
  id: string;
  kind: ActivityKind;
  who: string;
  image: string | null;
  /** What follows the name. */
  text: string;
  /** A comment excerpt. */
  quote: string | null;
  href: string;
  /** A comment the owner hid (only the owner ever gets one). */
  hidden: boolean;
  /** ISO time. */
  at: string;
  unread: boolean;
};

export type Notifications = { items: Notification[]; unread: number };
