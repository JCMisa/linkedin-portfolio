"use server";

import { z } from "zod";
import { COMMENT_IMAGE_FOLDER } from "@/features/projects/lib/attachments";
import { signCommentUpload, signUpload } from "@/lib/cloudinary";
import { enforceLimit } from "@/lib/rate-limit";
import { adminActionClient, authActionClient } from "@/lib/safe-action";
import { UPLOAD_FOLDERS } from "@/lib/upload-folders";

/**
 * Admin-only: returns a short-lived Cloudinary signature so the browser can
 * upload the file directly to Cloudinary. The file never passes through our
 * server, which keeps the server-action body limit at Next's 1 MB default.
 */
export const getUploadSignature = adminActionClient
  .inputSchema(z.object({ folder: z.enum(UPLOAD_FOLDERS) }))
  .action(async ({ parsedInput: { folder } }) => signUpload(folder));

/**
 * Signed-in members: a signature for ONE comment image. The folder
 * (jcm/comments/), formats (jpg, png, webp) and resize are fixed on the server;
 * the browser can't choose them. Rate limited, since each upload is stored.
 */
export const getCommentUploadSignature = authActionClient.action(
  async ({ ctx: { user } }) => {
    await enforceLimit("commentUpload", user.userId, "uploading images");
    return signCommentUpload(COMMENT_IMAGE_FOLDER);
  },
);
