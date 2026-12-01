import type { ReactionType } from "../constants";

/** The newest thing a visitor did on a post (the line above its author). */
export type PostActivity = {
  name: string;
  image: string | null;
} & (
  | { kind: "reaction"; reaction: ReactionType }
  | { kind: "comment" | "reply" | "share"; reaction: null }
);

const REACTION_VERBS: Record<ReactionType, string> = {
  like: "likes this",
  celebrate: "celebrates this",
  support: "supports this",
  love: "loves this",
  insightful: "finds this insightful",
  funny: "finds this funny",
};

const ACTION_VERBS = {
  comment: "commented on this",
  reply: "replied to a comment",
  share: "shared this",
};

/** What follows the person's name: "likes this", "shared this"… */
export const activityVerb = (activity: PostActivity) =>
  activity.kind === "reaction"
    ? REACTION_VERBS[activity.reaction]
    : ACTION_VERBS[activity.kind];

/** A tech name as a hashtag: "Tailwind CSS" → "#TailwindCSS". */
export const hashtag = (tech: string) => `#${tech.replace(/[\s.-]+/g, "")}`;

/** "github.com" for a link preview card; the link itself if it won't parse. */
export function linkDomain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
