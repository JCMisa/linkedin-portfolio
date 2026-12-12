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

const shortDateCache = new Map<string, Intl.DateTimeFormat>();
const dateTimeCache = new Map<string, Intl.DateTimeFormat>();
const manilaDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
});

function getCachedFormatter(
  cache: Map<string, Intl.DateTimeFormat>,
  options: Intl.DateTimeFormatOptions,
  timeZone?: string,
) {
  const key = timeZone ?? "__local__";
  let formatter = cache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", { ...options, timeZone });
    cache.set(key, formatter);
  }
  return formatter;
}

/** "Nov 24, 2026". */
export function formatShortDate(date: Date | string, timeZone?: string) {
  return getCachedFormatter(
    shortDateCache,
    { month: "short", day: "numeric", year: "numeric" },
    timeZone,
  ).format(new Date(date));
}

/** "Nov 24, 2026, 2:30 PM". */
export function formatDateTime(date: Date | string, timeZone?: string) {
  return getCachedFormatter(
    dateTimeCache,
    {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    },
    timeZone,
  ).format(new Date(date));
}

/** YYYY-MM-DD in Asia/Manila ("en-CA"). */
export function formatManilaDay(date: Date | string = new Date()) {
  return manilaDayFormat.format(new Date(date));
}
