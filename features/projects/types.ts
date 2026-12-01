import type { ProjectsType } from "@/db/schema";
import type { ReactionType } from "./constants";
import type { ReactionCount } from "./lib/reactions";

export interface OptimizedProject extends ProjectsType {
  reactionsCount: number;
  /** Up to three reaction types, most used first. */
  topReactions: ReactionCount[];
  /** The viewer's reaction (null when signed out or not reacted). */
  myReaction: ReactionType | null;
  commentsCount: number;
  sharesCount: number;
  latestCommenter: { name: string; image: string | null } | null;
}
