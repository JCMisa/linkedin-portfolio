import "server-only";
import { count, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { formatManilaDay } from "@/lib/time";
import { ADMIN_TIME_ZONE } from "./constants";

/*
 * SQL pieces shared by the admin reads: counts per window, with days
 * bucketed in the owner's time zone. Timestamps are stored as UTC
 * wall time (`timestamp` without zone), hence `at time zone 'UTC'` first.
 * The zone is inlined (not a bind parameter) so GROUP BY sees one expression.
 */
export const TZ = sql.raw(`'${ADMIN_TIME_ZONE}'`);
export const localDate = (col: PgColumn) =>
  sql`((${col} at time zone 'UTC') at time zone ${TZ})::date`;
export const today = sql`(now() at time zone ${TZ})::date`;

/** Rows from the last `days` local days, today included. */
export const inCurrent = (col: PgColumn, days: number) =>
  sql`${localDate(col)} > ${today} - ${days}::int`;
/** The `days` local days before the current window. */
export const inPrevious = (col: PgColumn, days: number) =>
  sql`${localDate(col)} <= ${today} - ${days}::int and ${localDate(col)} > ${today} - ${days * 2}::int`;

export const countWhere = (condition: SQL) =>
  sql<number>`count(*) filter (where ${condition})`.mapWith(Number);

/** All-time, current-window and previous-window counts for one table. */
export function periodCounts(col: PgColumn, days: number) {
  return {
    total: count(),
    current: countWhere(inCurrent(col, days)),
    previous: countWhere(inPrevious(col, days)),
  };
}

/** The last `days` dates in the owner's time zone, oldest first. */
export function lastLocalDays(days: number) {
  const [y, m, d] = formatManilaDay(new Date()).split("-").map(Number);
  // Walk back from local "today" at UTC noon (no DST edge can skip a day)
  const base = Date.UTC(y, m - 1, d, 12);
  return Array.from({ length: days }, (_, i) =>
    new Date(base - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10),
  );
}

/** `YYYY-MM-DD` rows → one number per day of `days`, zero-filled. */
export function toSeries(days: string[], rows: { day: string; n: number }[]) {
  const byDay = new Map(rows.map((r) => [r.day, r.n]));
  return days.map((day) => byDay.get(day) ?? 0);
}

/** Owner-timezone `YYYY-MM-DD` expression for daily SQL grouping. */
export const localDayText = (col: PgColumn) =>
  sql<string>`to_char(${localDate(col)}, 'YYYY-MM-DD')`;

/** Per-day counts in the current window, as YYYY-MM-DD → count. */
export function dailyCounts(col: PgColumn) {
  return {
    day: localDayText(col),
    n: count(),
  };
}
