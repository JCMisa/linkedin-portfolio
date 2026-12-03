import "server-only";
import { after } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { Comments } from "@/db/schema";
import { deleteImageById, getImageInfo } from "@/lib/cloudinary";
import { env } from "@/lib/env";
import { ActionError } from "@/lib/errors";
import { COMMENT_IMAGE_MAX_BYTES } from "../constants";
import {
  COMMENT_IMAGE_FORMATS,
  parseCommentImage,
  type CommentImage,
} from "./attachments";

/**
 * Checks an image the browser says it uploaded for a comment: the URL must
 * be ours (parseCommentImage), and Cloudinary must really hold it, in an
 * allowed format and within the size limit. A file that fails the size or
 * format check is deleted. Returns the URL as Cloudinary reports it.
 */
export async function verifyCommentImage(input: {
  url: string;
  publicId: string;
}): Promise<CommentImage> {
  const parsed = parseCommentImage(
    input,
    env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  );
  if (!parsed) throw new ActionError("That image can't be used.");

  const info = await getImageInfo(parsed.imagePublicId);
  if (!info) {
    throw new ActionError("The image didn't finish uploading. Try again.");
  }
  const formatOk = (COMMENT_IMAGE_FORMATS as readonly string[]).includes(
    info.format,
  );
  if (!formatOk || info.bytes > COMMENT_IMAGE_MAX_BYTES) {
    after(() => deleteImageById(parsed.imagePublicId));
    throw new ActionError(
      formatOk
        ? "Images must be 5 MB or smaller."
        : "Use a JPG, PNG or WebP image.",
    );
  }
  return { imageUrl: info.secureUrl, imagePublicId: parsed.imagePublicId };
}

/**
 * After a comment failed to save: deletes the image the browser uploaded
 * for it. Only one of ours in jcm/comments/ and only when no comment uses
 * it, so a request naming someone else's image can't remove it.
 */
export async function discardUnusedCommentImage(input: {
  url: string;
  publicId: string;
}) {
  const parsed = parseCommentImage(
    input,
    env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  );
  if (!parsed) return;
  const [used] = await db
    .select({ id: Comments.id })
    .from(Comments)
    .where(eq(Comments.imagePublicId, parsed.imagePublicId))
    .limit(1);
  if (!used) await deleteImageById(parsed.imagePublicId);
}
