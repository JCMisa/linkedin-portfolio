import type { ProjectsType } from "@/db/schema";
import type { ReactionType } from "./constants";
import type { PostActivity } from "./lib/post";
import type { ReactionCount, ReactionSummary } from "./lib/reactions";

export interface OptimizedProject extends ProjectsType {
  reactionsCount: number;
  /** Up to three reaction types, most used first. */
  topReactions: ReactionCount[];
  /** The viewer's reaction (null when signed out or not reacted). */
  myReaction: ReactionType | null;
  commentsCount: number;
  sharesCount: number;
  /** The newest thing a visitor did on the post; null when nothing has. */
  activity: PostActivity | null;
}

/** A project card on /projects, carrying public engagement totals. */
export interface ProjectGridItem extends ProjectsType {
  reactionsCount: number;
  commentsCount: number;
  sharesCount: number;
}

/** A post's reactions and shares (the project page's stats row). */
export type ProjectEngagement = ReactionSummary & { sharesCount: number };

/** Public profile summary for `@mentions` autocomplete on a project. */
export type CommentParticipant = {
  id: number;
  name: string;
  image: string | null;
  headline: string | null;
  isOwner: boolean;
};

/** Who is reading comments; decides hidden text and "my reaction". */
export type CommentViewer = { id: number; isOwner: boolean } | null;

/** A comment or reply as one viewer may see it. */
export type ProjectComment = {
  id: string;
  /** The top-level comment this replies to (null = top level). */
  parentId: string | null;
  /** Null when the comment is hidden and the viewer may not read it. */
  content: string | null;
  imageUrl: string | null;
  gifUrl: string | null;
  /** Hidden by the owner (the text is null unless the viewer may read it). */
  hidden: boolean;
  editedAt: Date | null;
  createdAt: Date;
  author: {
    id: number;
    name: string;
    image: string | null;
    headline: string | null;
    isOwner: boolean;
    memberSince: Date;
  };
  reactionsCount: number;
  topReactions: ReactionCount[];
  myReaction: ReactionType | null;
  /** Verified `@Name` participant names mentioned in this comment. */
  mentions: string[];
};

/** The thread a "?comment=<id>" link points into (GET /api/comments/:id). */
export type LinkedThread = { projectId: string; thread: ThreadComment };

/** A top-level comment with its thread summary. */
export type ThreadComment = ProjectComment & {
  replyCount: number;
  /** The newest reply, shown under the comment until the thread opens. */
  lastReply: ProjectComment | null;
};
