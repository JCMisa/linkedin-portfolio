"use server";

import { after } from "next/server";
import { updateTag } from "next/cache";
import { isOwner } from "@/lib/auth";
import { deleteImage } from "@/lib/cloudinary";
import { enforceLimit } from "@/lib/rate-limit";
import { adminActionClient, authActionClient } from "@/lib/safe-action";
import type { UsersType } from "@/db/schema";
import {
  insertComment,
  removeComment,
  updateCommentHidden,
  updateCommentText,
  upsertCommentReaction,
  type Actor,
} from "../lib/comment-writes";
import { COMMENTS_TAG } from "../queries";
import {
  commentIdSchema,
  createCommentSchema,
  editCommentSchema,
  setCommentHiddenSchema,
  setCommentReactionSchema,
} from "../schemas";

/*
 * Comment server actions. Identity comes from the session only (ctx.user);
 * the rules themselves live in ../lib/comment-writes.ts.
 */

const actorOf = (user: UsersType): Actor => ({
  id: user.id,
  isOwner: isOwner(user),
});

/** Adds a comment, or a reply when `parentId` is set. */
export const createComment = authActionClient
  .inputSchema(createCommentSchema)
  .action(async ({ parsedInput, ctx: { user } }) => {
    await enforceLimit("comment", user.userId, "commenting");
    const comment = await insertComment(actorOf(user), parsedInput);
    updateTag(COMMENTS_TAG);
    return comment;
  });

/** The author changes their comment's text (marked "edited"). */
export const editComment = authActionClient
  .inputSchema(editCommentSchema)
  .action(async ({ parsedInput, ctx: { user } }) => {
    await enforceLimit("comment", user.userId, "editing comments");
    const result = await updateCommentText(actorOf(user), parsedInput);
    updateTag(COMMENTS_TAG);
    return result;
  });

/** The owner hides a comment from everyone else, or shows it again. */
export const setCommentHidden = adminActionClient
  .inputSchema(setCommentHiddenSchema)
  .action(async ({ parsedInput }) => {
    const result = await updateCommentHidden(parsedInput);
    updateTag(COMMENTS_TAG);
    return result;
  });

/**
 * Deletes a comment with its replies and reactions. Its author or the owner
 * may; their images leave Cloudinary after the response.
 */
export const deleteComment = authActionClient
  .inputSchema(commentIdSchema)
  .action(async ({ parsedInput: { commentId }, ctx: { user } }) => {
    const { imageUrls, ...result } = await removeComment(
      actorOf(user),
      commentId,
    );
    updateTag(COMMENTS_TAG);
    if (imageUrls.length > 0) {
      after(() => Promise.all(imageUrls.map(deleteImage)));
    }
    return result;
  });

/** Sets, changes or (with `type: null`) removes your reaction on a comment. */
export const setCommentReaction = authActionClient
  .inputSchema(setCommentReactionSchema)
  .action(async ({ parsedInput, ctx: { user } }) => {
    await enforceLimit("like", user.userId, "reacting");
    const summary = await upsertCommentReaction(actorOf(user), parsedInput);
    updateTag(COMMENTS_TAG); // the cached first batch shows reaction counts
    return summary;
  });
