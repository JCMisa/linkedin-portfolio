import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { env } from "@/lib/env";

cloudinary.config({
  cloud_name: env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
});

/** Formats Cloudinary accepts for direct uploads (enforced via the signature). */
export const ALLOWED_IMAGE_FORMATS = "jpg,jpeg,png,webp,svg";
/** The resumes folder accepts PDFs and nothing else. */
const ALLOWED_PDF_FORMATS = "pdf";
/** Visitors' comment images: no SVG (it can carry script). */
const COMMENT_IMAGE_FORMATS = "jpg,jpeg,png,webp";
/** Comment images are scaled down on upload to fit this box. */
const COMMENT_IMAGE_TRANSFORMATION = "c_limit,w_2048,h_2048";

/**
 * Signs a direct browser-to-Cloudinary upload. Every signed parameter is
 * enforced by Cloudinary, so the client can't change the folder or formats.
 */
export function signUpload(folder: string) {
  const timestamp = Math.round(Date.now() / 1000);
  const allowed_formats =
    folder === "jcm/resumes" ? ALLOWED_PDF_FORMATS : ALLOWED_IMAGE_FORMATS;
  const params = { timestamp, folder, allowed_formats };
  const signature = cloudinary.utils.api_sign_request(
    params,
    env.CLOUDINARY_API_SECRET,
  );
  return {
    ...params,
    signature,
    apiKey: env.CLOUDINARY_API_KEY,
    cloudName: env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  };
}

/**
 * Signs a visitor's comment image upload: the folder, formats and a resize
 * are fixed here and enforced by Cloudinary.
 */
export function signCommentUpload(folder: string) {
  const timestamp = Math.round(Date.now() / 1000);
  const params = {
    timestamp,
    folder,
    allowed_formats: COMMENT_IMAGE_FORMATS,
    transformation: COMMENT_IMAGE_TRANSFORMATION,
  };
  const signature = cloudinary.utils.api_sign_request(
    params,
    env.CLOUDINARY_API_SECRET,
  );
  return {
    ...params,
    signature,
    apiKey: env.CLOUDINARY_API_KEY,
    cloudName: env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  };
}

/**
 * What Cloudinary has stored for a public id (size, format, URL), or null
 * when nothing was uploaded there. Uses the Admin API (rate limited by
 * Cloudinary), so call it once per comment, not per view.
 */
export async function getImageInfo(publicId: string) {
  try {
    const resource = await cloudinary.api.resource(publicId, {
      resource_type: "image",
    });
    return {
      bytes: Number(resource.bytes),
      format: String(resource.format),
      secureUrl: String(resource.secure_url),
    };
  } catch (error) {
    const status = (error as { error?: { http_code?: number } }).error
      ?.http_code;
    if (status === 404) return null;
    throw error;
  }
}

/** Best-effort delete by public id; never throws (see deleteImage). */
export async function deleteImageById(publicId: string) {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (error) {
    console.error("[cloudinary] failed to delete", publicId, error);
  }
}

/**
 * Extracts the public_id from a Cloudinary delivery URL, e.g.
 * https://res.cloudinary.com/<cloud>/image/upload/v123/<folder>/<name>.<ext>
 */
function extractPublicId(url: string): string | null {
  const match = url.match(/\/image\/upload\/(.+)$/);
  if (!match) return null;

  const parts = match[1].replace(/^v\d+\//, "").split("/");
  const fileIndex = parts.findIndex((part) => part.includes("."));
  if (fileIndex === -1) return null;

  return (
    parts
      .slice(0, fileIndex + 1)
      .join("/")
      .replace(/\.[^.]+$/, "") || null
  );
}

/**
 * Best-effort delete of a Cloudinary image. Never throws: a failed cleanup
 * must not block the DB operation that triggered it. Non-Cloudinary URLs
 * are ignored.
 */
export async function deleteImage(url: string | null | undefined) {
  if (!url || !url.includes("res.cloudinary.com")) return;

  const publicId = extractPublicId(url);
  if (!publicId) {
    console.warn("[cloudinary] could not parse public_id from", url);
    return;
  }

  try {
    const { result } = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
    });
    if (result !== "ok" && result !== "not found") {
      console.warn("[cloudinary] destroy returned", result, "for", publicId);
    }
  } catch (error) {
    console.error("[cloudinary] failed to delete", publicId, error);
  }
}

/** Deletes `previous` only when it was replaced by a different image. */
export async function deleteReplacedImage(
  previous: string | null | undefined,
  next: string | null | undefined,
) {
  if (previous && next && previous !== next) await deleteImage(previous);
}
