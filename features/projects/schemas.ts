import { z } from "zod";
import { UUID_PATTERN } from "@/lib/keyset-patterns";

/** Shared by server actions (validation) and forms (Phase 5, react-hook-form). */

import { richTextFieldSchema } from "@/lib/rich-text-schema";
import {
  normalizeGifQuery,
  COMMENT_MAX_LENGTH,
  PROJECT_CATEGORIES,
  PROJECT_DESCRIPTION_MAX_HTML,
  PROJECT_DESCRIPTION_MAX_PLAIN,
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
  description: richTextFieldSchema({
    label: "Description",
    required: true,
    maxPlain: PROJECT_DESCRIPTION_MAX_PLAIN,
    maxHtml: PROJECT_DESCRIPTION_MAX_HTML,
  }),
  imageUrl: z.url({ message: "Upload a project image" }),
  githubUrl: optionalUrl,
  liveUrl: optionalUrl,
  category: z.enum(PROJECT_CATEGORIES, { message: "Select a category" }),
  techStacks: z
    .array(z.string().trim().min(1))
    .min(1, "Add at least one technology"),
  featured: z.boolean().default(false),
});
export type ProjectInput = z.input<typeof projectInputSchema>;

export const updateProjectSchema = projectInputSchema.extend({
  id: z.uuid(),
});

export const setProjectFeaturedSchema = z.object({
  projectId: z.uuid(),
  featured: z.boolean(),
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

/** An image the browser uploaded with getCommentUploadSignature. */
const commentImageInput = z.object({
  url: z.string().max(500),
  publicId: z.string().max(200),
});
/** A GIF picked from GIPHY. */
const commentGifInput = z.object({
  id: z.string().max(64),
  url: z.string().max(500),
});

const mentionUserIdsInput = z
  .array(z.number().int().positive())
  .max(20)
  .optional();

/**
 * A comment, or a reply to `parentId`: text, one attachment (an image or
 * a GIF), or both. The action checks that the attachment is really ours.
 */
export const createCommentSchema = z
  .object({
    projectId: z.uuid(),
    parentId: z.uuid().optional(),
    content: commentText,
    image: commentImageInput.optional(),
    gif: commentGifInput.optional(),
    mentionUserIds: mentionUserIdsInput,
  })
  .refine((c) => c.content || c.image || c.gif, {
    message: "Comment can't be empty",
    path: ["content"],
  })
  .refine((c) => !(c.image && c.gif), {
    message: "Attach an image or a GIF, not both.",
  });
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

/**
 * May be "" when the comment keeps an image or GIF (checked by the action).
 * `removeAttachment` drops the comment's image or GIF.
 */
export const editCommentSchema = z.object({
  commentId: z.uuid(),
  content: commentText,
  removeAttachment: z.boolean().optional(),
  mentionUserIds: mentionUserIdsInput,
});

/** GET /api/gifs: a search ("" = trending) and how far in. */
export const gifQuerySchema = z.object({
  // Normalized so "Cat", "cat " and "CAT" share one cache entry
  q: z.string().max(100).default("").transform(normalizeGifQuery),
  offset: z.coerce.number().int().min(0).max(4975).default(0),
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

const PROJECT_CURSOR_PATTERN = new RegExp(
  String.raw`^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z\|${UUID_PATTERN}$`,
  "i",
);

/** Query-string params for GET /api/projects (feed + search). */
export const projectsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(PROJECT_CATEGORIES).optional(),
  cursor: z.string().regex(PROJECT_CURSOR_PATTERN, "Invalid cursor").optional(),
  limit: z.coerce.number().int().min(1).max(50).default(5),
});
export type ProjectsQuery = z.infer<typeof projectsQuerySchema>;
