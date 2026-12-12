/** Default maximum visible plain-text characters allowed in rich-text fields. */
export const RICH_TEXT_DEFAULT_MAX_PLAIN = 5000;

/** Default upper bound on serialized HTML stored for rich-text fields. */
export const RICH_TEXT_DEFAULT_MAX_HTML = 15000;

/** Allowlisted link protocols for rich-text anchors (`https://`, `http://`, `mailto:`). */
export const RICH_TEXT_ALLOWED_PROTOCOLS = /^(https?:\/\/|mailto:)/i;
