import "server-only";
import {
  and,
  eq,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { db } from "@/db";
import {
  CommentMentions,
  CommentReactions,
  Comments,
  Projects,
  Users,
} from "@/db/schema";
import { env } from "@/lib/env";
import { ActionError } from "@/lib/errors";
import type { ReactionType } from "../constants";
import type { CommentGif, CommentImage } from "./attachments";
import { getReactionTotals } from "./comment-reactions";
import type { ReactionSummary } from "./reactions";

/**
 * The comment rules, apart from the server actions so they can be tested
 * directly. NOT a "use server" module: nothing here is callable from the
 * browser. The actions pass in who is acting, taken from the session.
 */

/** The signed-in user doing something; `isOwner` comes from lib/auth. */
export type Actor = { id: number; isOwner: boolean };

const NOT_FOUND = "That comment no longer exists.";
const WORD_CHAR = /[\p{L}\p{N}_]/u;
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Resolves which verified `participants` are actually `@Name`-mentioned in
 * `content`, preferring `candidateIds` when two participants share a name.
 */
export function extractMentionIds(
  content: string,
  participants: ReadonlyArray<{ id: number; name: string }>,
  candidateIds?: readonly number[],
  excludeUserId?: number,
): number[] {
  if (!content.includes("@") || participants.length === 0) return [];

  const preferred = new Set(candidateIds ?? []);
  const ordered = [...participants]
    .filter((p) => p.id !== excludeUserId && p.name.trim().length > 0)
    .sort((a, b) => {
      const lenDiff = b.name.length - a.name.length;
      if (lenDiff !== 0) return lenDiff;
      return Number(preferred.has(b.id)) - Number(preferred.has(a.id));
    });

  // Claim matched spans so a shorter name doesn't double-match inside a
  // longer one (e.g. "@Alice" inside "@Alice Smith").
  const claimed = new Set<number>();
  const matchedIds: number[] = [];
  const seenIds = new Set<number>();

  for (const participant of ordered) {
    if (seenIds.has(participant.id)) continue;
    const pattern = new RegExp(
      `@${escapeRegExp(participant.name)}(?=$|[^\\p{L}\\p{N}_])`,
      "giu",
    );
    let hit: RegExpExecArray | null;
    while ((hit = pattern.exec(content)) !== null) {
      const start = hit.index;
      if (start > 0 && WORD_CHAR.test(content[start - 1])) continue;
      const end = start + hit[0].length;
      let overlaps = false;
      for (let i = start; i < end; i++) {
        if (claimed.has(i)) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;
      for (let i = start; i < end; i++) claimed.add(i);
      seenIds.add(participant.id);
      matchedIds.push(participant.id);
      break;
    }
  }

  return matchedIds;
}

async function getProjectMentionCandidates(projectId: string) {
  const commenters = db
    .selectDistinct({ userId: Comments.userId })
    .from(Comments)
    .where(and(eq(Comments.projectId, projectId), isNull(Comments.hiddenAt)));

  return db
    .select({ id: Users.id, name: Users.name })
    .from(Users)
    .where(
      or(
        eq(Users.userId, env.OWNER_CLERK_USER_ID),
        inArray(Users.id, commenters),
      ),
    );
}

/**
 * Verifies `@mentions` in `content` against real project participants and
 * keeps `comment_mentions` synced for `commentId`.
 */
export async function syncCommentMentions(
  commentId: string,
  projectId: string,
  actorId: number,
  content: string,
  mentionUserIds?: readonly number[],
) {
  const ids = content.includes("@")
    ? extractMentionIds(
        content,
        await getProjectMentionCandidates(projectId),
        mentionUserIds,
        actorId,
      )
    : [];

  if (ids.length === 0) {
    await db
      .delete(CommentMentions)
      .where(eq(CommentMentions.commentId, commentId));
    return [];
  }

  await db
    .delete(CommentMentions)
    .where(
      and(
        eq(CommentMentions.commentId, commentId),
        notInArray(CommentMentions.mentionedUserId, ids),
      ),
    );
  await db
    .insert(CommentMentions)
    .values(ids.map((mentionedUserId) => ({ commentId, mentionedUserId })))
    .onConflictDoNothing();
  return ids;
}

async function findComment(commentId: string) {
  const [comment] = await db
    .select({
      userId: Comments.userId,
      projectId: Comments.projectId,
      parentId: Comments.parentId,
      content: Comments.content,
      imageUrl: Comments.imageUrl,
      gifUrl: Comments.gifUrl,
    })
    .from(Comments)
    .where(eq(Comments.id, commentId))
    .limit(1);
  if (!comment) throw new ActionError(NOT_FOUND);
  return comment;
}

/**
 * Adds a comment, or a reply when `parentId` is set. Replies are one level
 * deep: replying to a reply attaches to that reply's top-level comment, and
 * `replyToId` keeps the comment actually answered. That comment must belong
 * to the same project.
 */
export async function insertComment(
  actor: Actor,
  input: {
    projectId: string;
    /** The comment being replied to (top level or a reply). */
    parentId?: string;
    content: string;
    /** Already checked by the action (lib/attachments.ts). */
    attachment?: CommentImage | CommentGif;
    mentionUserIds?: number[];
  },
) {
  if (!input.content && !input.attachment) {
    throw new ActionError("Comment can't be empty");
  }
  let parentId: string | null = null;
  if (input.parentId) {
    const parent = await findComment(input.parentId);
    if (parent.projectId !== input.projectId) throw new ActionError(NOT_FOUND);
    parentId = parent.parentId ?? input.parentId;
  } else {
    const [project] = await db
      .select({ id: Projects.id })
      .from(Projects)
      .where(eq(Projects.id, input.projectId))
      .limit(1);
    if (!project) throw new ActionError("Project not found.");
  }

  const [comment] = await db
    .insert(Comments)
    .values({
      projectId: input.projectId,
      parentId,
      replyToId: input.parentId,
      content: input.content,
      userId: actor.id,
      ...input.attachment,
    })
    .returning({ id: Comments.id, parentId: Comments.parentId });
  if (input.content.includes("@")) {
    await syncCommentMentions(
      comment.id,
      input.projectId,
      actor.id,
      input.content,
      input.mentionUserIds,
    );
  }
  return comment;
}

/**
 * Changes a comment's text and can remove its image or GIF. Only its author
 * may, not even the owner. Returns the removed image's URL, to delete.
 */
export async function updateCommentText(
  actor: Actor,
  input: {
    commentId: string;
    content: string;
    removeAttachment?: boolean;
    mentionUserIds?: number[];
  },
) {
  const comment = await findComment(input.commentId);
  if (comment.userId !== actor.id) {
    throw new ActionError("You can only edit your own comments.");
  }
  const hasAttachment = !!(comment.imageUrl || comment.gifUrl);
  const removing = !!input.removeAttachment && hasAttachment;
  if (!input.content && (!hasAttachment || removing)) {
    throw new ActionError("Comment can't be empty");
  }
  if (input.content === comment.content && !removing) {
    return { id: input.commentId, removedImageUrl: null };
  }

  const now = new Date();
  const [updated] = await db
    .update(Comments)
    .set({
      content: input.content,
      editedAt: now,
      updatedAt: now,
      ...(removing && {
        imageUrl: null,
        imagePublicId: null,
        gifUrl: null,
        gifId: null,
      }),
    })
    .where(and(eq(Comments.id, input.commentId), eq(Comments.userId, actor.id)))
    .returning({ id: Comments.id });
  if (!updated) throw new ActionError(NOT_FOUND);
  if (input.content !== comment.content) {
    await syncCommentMentions(
      updated.id,
      comment.projectId,
      actor.id,
      input.content,
      input.mentionUserIds,
    );
  }
  return {
    id: updated.id,
    removedImageUrl: removing ? comment.imageUrl : null,
  };
}

/**
 * Hides or shows a comment. The owner check is the caller's job
 * (adminActionClient); hiding again keeps the first time.
 */
export async function updateCommentHidden(input: {
  commentId: string;
  hidden: boolean;
}) {
  const [updated] = await db
    .update(Comments)
    .set({
      hiddenAt: input.hidden
        ? sql`coalesce(${Comments.hiddenAt}, now())`
        : null,
    })
    .where(eq(Comments.id, input.commentId))
    .returning({ id: Comments.id, projectId: Comments.projectId });
  if (!updated) throw new ActionError(NOT_FOUND);
  return updated;
}

/**
 * Deletes a comment with its replies and reactions (FK cascade). Its author
 * or the owner may. Returns the image URLs to remove from Cloudinary.
 */
export async function removeComment(actor: Actor, commentId: string) {
  const comment = await findComment(commentId);
  if (comment.userId !== actor.id && !actor.isOwner) {
    throw new ActionError("You can only delete your own comments.");
  }

  // Read before the cascade removes the replies' rows
  const images = await db
    .select({ url: Comments.imageUrl })
    .from(Comments)
    .where(
      and(
        or(eq(Comments.id, commentId), eq(Comments.parentId, commentId)),
        isNotNull(Comments.imageUrl),
      ),
    );

  await db.delete(Comments).where(eq(Comments.id, commentId));
  return {
    id: commentId,
    projectId: comment.projectId,
    imageUrls: images.map((i) => i.url).filter((url) => url !== null),
  };
}

/*
 * Deleting a project or an account removes comment rows by FK cascade, which
 * leaves their images in Cloudinary. Read these URLs before such a delete.
 */

/** Images attached anywhere in a project's comments. */
export async function commentImagesOfProject(projectId: string) {
  const rows = await db
    .select({ url: Comments.imageUrl })
    .from(Comments)
    .where(
      and(eq(Comments.projectId, projectId), isNotNull(Comments.imageUrl)),
    );
  return rows.map((r) => r.url).filter((url) => url !== null);
}

/**
 * Images lost with an account (by its Clerk id): on the person's own
 * comments, and on other people's replies to them.
 */
export async function commentImagesOfUser(clerkId: string) {
  const own = db
    .select({ id: Comments.id })
    .from(Comments)
    .innerJoin(Users, eq(Comments.userId, Users.id))
    .where(eq(Users.userId, clerkId));
  const rows = await db
    .select({ url: Comments.imageUrl })
    .from(Comments)
    .where(
      and(
        or(inArray(Comments.id, own), inArray(Comments.parentId, own)),
        isNotNull(Comments.imageUrl),
      ),
    );
  return rows.map((r) => r.url).filter((url) => url !== null);
}

/** Sets, changes or (with `type: null`) removes a reaction on a comment. */
export async function upsertCommentReaction(
  actor: Actor,
  input: { commentId: string; type: ReactionType | null },
): Promise<ReactionSummary> {
  await findComment(input.commentId);
  const mine = and(
    eq(CommentReactions.commentId, input.commentId),
    eq(CommentReactions.userId, actor.id),
  );

  if (input.type === null) {
    await db.delete(CommentReactions).where(mine);
  } else {
    await db
      .insert(CommentReactions)
      .values({
        commentId: input.commentId,
        userId: actor.id,
        type: input.type,
      })
      .onConflictDoUpdate({
        target: [CommentReactions.userId, CommentReactions.commentId],
        set: { type: input.type },
      });
  }

  return {
    myReaction: input.type,
    ...(await getReactionTotals(input.commentId)),
  };
}
