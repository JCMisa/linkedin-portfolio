import "server-only";
import { createHash } from "node:crypto";

// Link previews, crawlers and scripts shouldn't count as views
const BOT_UA =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|discord|telegram|microlink|headless|curl|wget|python|node-fetch|axios/i;

/** True when the request User-Agent belongs to a crawler, previewer or script. */
export function isBotRequest(headers: Headers) {
  return BOT_UA.test(headers.get("user-agent") ?? "");
}

/**
 * A one-way hash of the caller's IP, for rate limiting visitors who may not
 * be signed in. Only ever used as a limiter key; never stored in the database.
 */
export function visitorHash(headers: Headers) {
  const ip =
    headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "";
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}
