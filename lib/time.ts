/**
 * LinkedIn-style short age: "now", "5m", "3h", "2d", "3w", "4mo", "2y".
 * Pass the current time from `useNow()` in client components, so nothing
 * reads the clock while a page prerenders.
 */
export function timeAgo(date: Date | string, now: Date) {
  const seconds = (now.getTime() - new Date(date).getTime()) / 1000;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  if (days < 30) return `${Math.floor(days / 7)}w`;
  if (days < 365) return `${Math.floor(days / 30)}mo`;
  return `${Math.floor(days / 365)}y`;
}

const monthYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  // Fixed zone: the server and the browser must print the same text
  timeZone: "UTC",
});

/** "Mar 2026". */
export const formatMonthYear = (date: Date | string) =>
  monthYear.format(new Date(date));
