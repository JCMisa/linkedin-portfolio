import type { ReactionType } from "../constants";

/** Something a visitor did on a post. */
export type PostEvent =
  | { kind: "reaction"; reaction: ReactionType }
  | { kind: "comment" | "reply" | "share"; reaction: null };

/** The newest thing a visitor did on a post (the line above its author). */
export type PostActivity = { name: string; image: string | null } & PostEvent;

type Verb = (target: string | undefined) => string;

const REACTION_VERBS: Record<ReactionType, Verb> = {
  like: (t = "this") => `likes ${t}`,
  celebrate: (t = "this") => `celebrates ${t}`,
  support: (t = "this") => `supports ${t}`,
  love: (t = "this") => `loves ${t}`,
  insightful: (t = "this") => `finds ${t} insightful`,
  funny: (t = "this") => `finds ${t} funny`,
};

const ACTION_VERBS: Record<"comment" | "reply" | "share", Verb> = {
  comment: (t = "this") => `commented on ${t}`,
  reply: (t) => (t ? `replied to a comment on ${t}` : "replied to a comment"),
  share: (t = "this") => `shared ${t}`,
};

/**
 * What follows the person's name: "likes this", "shared this"… With a
 * `target` (a project title), it names the post instead of "this".
 */
export const activityVerb = (event: PostEvent, target?: string) =>
  event.kind === "reaction"
    ? REACTION_VERBS[event.reaction](target)
    : ACTION_VERBS[event.kind](target);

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
