import { z } from "zod";

/** Shared by server actions (validation) and forms (Phase 5, react-hook-form). */

import {
  COMMENT_MAX_LENGTH,
  PROJECT_CATEGORIES,
  REACTION_TYPES,
  SHARE_CHANNELS,
} from "./constants";

export { PROJECT_CATEGORIES, type ProjectCategory } from "./constants";

/**
 * An optional URL field: "" (empty input) is allowed and stored as null.
 * Also accepts null so parsing is idempotent (the form resolver parses once,
 * the server action parses the result again).
 */
const optionalUrl = z
  .union([
    z.url({ message: "Enter a valid URL (https://…)" }),
    z.literal(""),
    z.null(),
  ])
  .optional()
  .transform((v) => v || null);

export const projectInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(150),
  description: z.string().trim().min(1, "Description is required").max(5000),
  imageUrl: z.url({ message: "Upload a project image" }),
  githubUrl: optionalUrl,
  liveUrl: optionalUrl,
  category: z.enum(PROJECT_CATEGORIES, { message: "Select a category" }),
  techStacks: z
    .array(z.string().trim().min(1))
    .min(1, "Add at least one technology"),
});
export type ProjectInput = z.input<typeof projectInputSchema>;

export const updateProjectSchema = projectInputSchema.extend({
  id: z.uuid(),
});

export const projectIdSchema = z.object({ projectId: z.uuid() });

/** `type: null` removes the reaction. */
export const setProjectReactionSchema = z.object({
  projectId: z.uuid(),
  type: z.enum(REACTION_TYPES).nullable(),
});

export const recordShareSchema = z.object({
  projectId: z.uuid(),
  channel: z.enum(SHARE_CHANNELS),
});

const commentText = z
  .string()
  .trim()
  .max(COMMENT_MAX_LENGTH, "Comment is too long");

/**
 * A comment, or a reply to `parentId`. Text is required until images and
 * GIFs can be attached (Phase 6 of the post redesign).
 */
export const createCommentSchema = z.object({
  projectId: z.uuid(),
  parentId: z.uuid().optional(),
  content: commentText.min(1, "Comment can't be empty"),
});

/** May be "" when the comment has an image or GIF (checked by the action). */
export const editCommentSchema = z.object({
  commentId: z.uuid(),
  content: commentText,
});

export const setCommentHiddenSchema = z.object({
  commentId: z.uuid(),
  hidden: z.boolean(),
});

/** `type: null` removes the reaction. */
export const setCommentReactionSchema = z.object({
  commentId: z.uuid(),
  type: z.enum(REACTION_TYPES).nullable(),
});

export const commentIdSchema = z.object({ commentId: z.uuid() });

/** Query-string params for GET /api/projects (feed + search). */
export const projectsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(PROJECT_CATEGORIES).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(5),
});
export type ProjectsQuery = z.infer<typeof projectsQuerySchema>;
