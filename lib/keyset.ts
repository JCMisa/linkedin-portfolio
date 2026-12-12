import "server-only";
import { sql, type SQL } from "drizzle-orm";

/*
 * Keyset pagination (admin lists, project comments and likes). A cursor is
 * "<timestamp>|<key>" taken from the last row of the previous batch, where
 * the timestamp keeps Postgres's full microsecond precision (as text), so
 * rows sharing a millisecond are neither skipped nor repeated. Route
 * handlers validate cursors (`keysetPattern`, or the admin schemas) before
 * they reach these helpers.
 */

/** zod-free pattern for "<timestamp>|<key>"; `key` is a regex source. */
export const keysetPattern = (key: string) =>
  new RegExp(
    String.raw`^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}\|` + key + "$",
    "i",
  );

/** zod-free pattern for "<integer score>|<timestamp>|<key>". */
export const relevantKeysetPattern = (key: string) =>
  new RegExp(
    String.raw`^-?\d+\|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}\|` +
      key +
      "$",
    "i",
  );

export const UUID_PATTERN =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** Microsecond-precision text of a timestamp expression (for cursors). */
export const cursorTime = (expr: SQL | SQL.Aliased | unknown) =>
  sql<string>`to_char(${expr}, 'YYYY-MM-DD"T"HH24:MI:SS.US')`;

/** "<time>|<key>" → its parts (the key may itself contain "|"). */
export function splitCursor(cursor: string) {
  const at = cursor.slice(0, cursor.indexOf("|"));
  const key = cursor.slice(at.length + 1);
  return { at, key };
}

/**
 * Rows after the cursor for `order by <time> <dir>, <id> <dir>`.
 * `idType` casts the key the way the id column is stored.
 */
export function afterCursor(
  cursor: string | undefined,
  time: unknown,
  id: unknown,
  {
    idType = "uuid",
    dir = "desc",
  }: { idType?: "uuid" | "int"; dir?: "asc" | "desc" } = {},
): SQL | undefined {
  if (!cursor) return undefined;
  const { at, key } = splitCursor(cursor);
  const keyValue =
    idType === "int" ? sql`${Number(key)}::int` : sql`${key}::uuid`;
  return dir === "desc"
    ? sql`(${time}, ${id}) < (${at}::timestamp, ${keyValue})`
    : sql`(${time}, ${id}) > (${at}::timestamp, ${keyValue})`;
}

/** Keep `limit` rows; the extra one fetched only says whether more exist. */
export function toPage<T>(
  rows: T[],
  limit: number,
  cursorOf: (row: T) => string,
) {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return {
    items,
    nextCursor: rows.length > limit && last ? cursorOf(last) : null,
  };
}
