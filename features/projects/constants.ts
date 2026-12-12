/**
 * Zod-free project constants. Client code that only needs these values
 * (e.g. the URL filter parsers) imports from here so zod isn't bundled.
 * db/schema.ts also reads the reaction types and share channels to build
 * its CHECK constraints, so adding one here needs a migration.
 */
export const PROJECT_CATEGORIES = ["software", "virtual", "others"] as const;
export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

/** Display names for the categories (filters, result summaries). */
export const PROJECT_CATEGORY_LABELS: Record<ProjectCategory, string> = {
  software: "Software & AI",
  virtual: "Design & Assistance",
  others: "Others",
};

/** Longest comment or reply, in characters (server and composer). */
export const COMMENT_MAX_LENGTH = 2000;

/** Top-level comment sort orders (`relevant` is the LinkedIn default). */
export const COMMENT_SORTS = ["relevant", "recent"] as const;
export type CommentSort = (typeof COMMENT_SORTS)[number];
export const DEFAULT_COMMENT_SORT: CommentSort = "relevant";
export const COMMENT_SORT_LABELS: Record<CommentSort, string> = {
  relevant: "Most relevant",
  recent: "Most recent",
};

/** Maximum visible plain-text characters allowed in a project description. */
export const PROJECT_DESCRIPTION_MAX_PLAIN = 5000;

/** Upper bound on serialized HTML stored for a project description. */
export const PROJECT_DESCRIPTION_MAX_HTML = 15000;

/** Biggest image a comment may attach (checked in the browser and server). */
export const COMMENT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
/** File types the comment image picker accepts. */
export const COMMENT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * One spelling per GIF search ("  Cat  Memes" → "cat memes"), used by the
 * picker and the server, so repeats hit the same cache entries and don't
 * spend GIPHY API calls.
 */
export const normalizeGifQuery = (q: string) =>
  q.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 50);

/**
 * The six reactions, in the order the reaction bar shows them. Used for
 * posts (the `likes` table) and comments (`comment_reactions`).
 */
export const REACTION_TYPES = [
  "like",
  "celebrate",
  "support",
  "love",
  "insightful",
  "funny",
] as const;
export type ReactionType = (typeof REACTION_TYPES)[number];

export const REACTION_LABELS: Record<ReactionType, string> = {
  like: "Like",
  celebrate: "Celebrate",
  support: "Support",
  love: "Love",
  insightful: "Insightful",
  funny: "Funny",
};

/** Fluent Emoji SVGs (MIT) in public/reactions/. */
export const REACTION_ICONS: Record<ReactionType, string> = {
  like: "/reactions/like.svg",
  celebrate: "/reactions/celebrate.svg",
  support: "/reactions/support.svg",
  love: "/reactions/love.svg",
  insightful: "/reactions/insightful.svg",
  funny: "/reactions/funny.svg",
};

/**
 * Where a share went (`project_shares.channel`). "native" is the phone's
 * share sheet (where Messenger and Instagram appear).
 */
export const SHARE_CHANNELS = [
  "copy",
  "linkedin",
  "facebook",
  "x",
  "whatsapp",
  "telegram",
  "email",
  "native",
] as const;
export type ShareChannel = (typeof SHARE_CHANNELS)[number];

export const SHARE_CHANNEL_LABELS: Record<ShareChannel, string> = {
  copy: "Copy link",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  x: "X",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  email: "Email",
  native: "More…",
};
