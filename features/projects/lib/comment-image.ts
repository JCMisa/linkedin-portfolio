import "server-only";
import { after } from "next/server";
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
