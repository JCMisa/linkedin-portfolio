/** zod-free values, safe to import from client components. */

/** The bell lists this many of the newest notifications. */
export const NOTIFICATIONS_LIMIT = 20;
/** The badge reads "9+" above this. */
export const BADGE_MAX = 9;
/** How often the bell refreshes while the tab is visible. */
export const NOTIFICATIONS_REFRESH_MS = 2 * 60_000;
/** Max length of a `notification_reads.notificationId` key. */
export const NOTIFICATION_ID_MAX = 160;
