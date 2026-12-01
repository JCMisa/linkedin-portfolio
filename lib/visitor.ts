import "server-only";
import { createHash } from "node:crypto";

/**
 * A one-way hash of the caller's IP, for rate limiting visitors who may not
 * be signed in. Only ever used as a limiter key; never stored in the database.
 */
export function visitorHash(headers: Headers) {
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}
