/**
 * Pure language-code helpers for "See translation" on comments (tested in
 * `language.test.ts`).
 */

/** Below this, the detector's guess isn't trusted (short comments). */
const MIN_CONFIDENCE = 0.5;

/** "es-419" → "es", "tl" → "fil", "zh-TW" → "zh-Hant". */
export function normalizeLanguage(tag: string) {
  const [base, ...rest] = tag.toLowerCase().split("-");
  if (base === "tl") return "fil";
  if (base === "zh" && rest.some((p) => ["hant", "tw", "hk", "mo"].includes(p)))
    return "zh-Hant";
  return base;
}

export type Detection = { detectedLanguage: string; confidence: number };

/** The detector's best guess, or null when it isn't sure. */
export function detectedSource(detections: readonly Detection[]) {
  const best = detections[0];
  if (!best || best.detectedLanguage === "und") return null;
  if (best.confidence < MIN_CONFIDENCE) return null;
  return normalizeLanguage(best.detectedLanguage);
}

/**
 * The language to offer a comment in: the one the page is translated to,
 * else the visitor's own when it isn't the site's. Null: nothing to offer.
 */
export function readerLanguage(
  pageLanguage: string | null,
  browserLanguage: string,
  siteLanguage = "en",
) {
  if (pageLanguage) return pageLanguage;
  const own = normalizeLanguage(browserLanguage);
  return own && own !== siteLanguage ? own : null;
}
