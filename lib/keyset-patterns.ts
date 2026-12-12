/** Zod-free cursor regex helpers safe to import in both client schemas and server keyset utilities. */

export const TIME_CURSOR_PATTERN = String.raw`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}`;

export const UUID_PATTERN =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** Pattern for `"<timestamp>|<key>"`; `key` is a regex source. */
export const keysetPattern = (key: string) =>
  new RegExp(String.raw`^${TIME_CURSOR_PATTERN}\|${key}$`, "i");

/** Pattern for `"<integer score>|<timestamp>|<key>"`. */
export const relevantKeysetPattern = (key: string) =>
  new RegExp(String.raw`^-?\d+\|${TIME_CURSOR_PATTERN}\|${key}$`, "i");
