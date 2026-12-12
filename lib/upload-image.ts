import { getActionError } from "@/lib/action-result";
import {
  COMMENT_IMAGE_MAX_BYTES,
  COMMENT_IMAGE_TYPES,
} from "@/features/projects/constants";
import {
  getCommentUploadSignature,
  getUploadSignature,
} from "@/lib/upload-actions";
import type { UploadFolder } from "@/lib/upload-folders";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];

/**
 * Uploads an image straight from the browser to Cloudinary using a
 * server-issued signature, and returns its HTTPS URL. Throws a readable error.
 */
export async function uploadImageFile(
  file: File,
  folder: UploadFolder = "jcm",
): Promise<string> {
  // Fast client-side checks (Cloudinary also enforces formats via the signature)
  if (!IMAGE_TYPES.includes(file.type)) {
    throw new Error("Use a JPG, PNG, WebP or SVG image.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image must be 10 MB or smaller.");
  }
  return uploadToCloudinary(file, folder);
}

/** Uploads a resume PDF (10 MB max) to the resumes folder. */
export async function uploadPdfFile(file: File): Promise<string> {
  if (file.type !== "application/pdf") throw new Error("Use a PDF file.");
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("PDF must be 10 MB or smaller.");
  }
  return uploadToCloudinary(file, "jcm/resumes");
}

async function uploadToCloudinary(
  file: File,
  folder: UploadFolder,
): Promise<string> {
  const signed = await getUploadSignature({ folder });
  const error = getActionError(signed, "Couldn't start the upload.");
  if (error || !signed?.data) throw new Error(error ?? "Upload failed.");

  const { apiKey, cloudName, signature, timestamp, allowed_formats } =
    signed.data;
  const body = new FormData();
  body.append("file", file);
  body.append("api_key", apiKey);
  body.append("timestamp", String(timestamp));
  body.append("signature", signature);
  body.append("folder", folder);
  body.append("allowed_formats", allowed_formats);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    { method: "POST", body },
  );
  const json = (await res.json().catch(() => null)) as {
    secure_url?: string;
    error?: { message?: string };
  } | null;

  if (!res.ok || !json?.secure_url) {
    throw new Error(json?.error?.message ?? "Upload failed.");
  }
  return json.secure_url;
}

/** An uploaded comment image, as the comment action expects it. */
export type UploadedCommentImage = { url: string; publicId: string };

/**
 * The file problem a member should see before uploading a comment image,
 * or null when it's fine. (The server checks the stored file again.)
 */
export function checkCommentImage(file: File): string | null {
  if (!COMMENT_IMAGE_TYPES.includes(file.type)) {
    return "Use a JPG, PNG or WebP image.";
  }
  if (file.size > COMMENT_IMAGE_MAX_BYTES) {
    return "Images must be 5 MB or smaller.";
  }
  return null;
}

/**
 * Uploads a comment image straight to Cloudinary with a member signature
 * (folder and formats fixed by the server), reporting progress from 0 to 1.
 * Rejects with a readable message; an abort rejects with an AbortError.
 */
export async function uploadCommentImage(
  file: File,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<UploadedCommentImage> {
  const problem = checkCommentImage(file);
  if (problem) throw new Error(problem);

  const signed = await getCommentUploadSignature();
  const error = getActionError(signed, "Couldn't start the upload.");
  if (error || !signed?.data) throw new Error(error ?? "Upload failed.");
  const {
    apiKey,
    cloudName,
    signature,
    timestamp,
    folder,
    allowed_formats,
    transformation,
  } = signed.data;

  const body = new FormData();
  body.append("file", file);
  body.append("api_key", apiKey);
  body.append("timestamp", String(timestamp));
  body.append("signature", signature);
  body.append("folder", folder);
  body.append("allowed_formats", allowed_formats);
  body.append("transformation", transformation);

  // XMLHttpRequest, because fetch can't report upload progress
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(
      "POST",
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    );
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      let json: {
        secure_url?: string;
        public_id?: string;
        error?: { message?: string };
      } | null = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {}
      if (
        xhr.status >= 200 &&
        xhr.status < 300 &&
        json?.secure_url &&
        json.public_id
      ) {
        resolve({ url: json.secure_url, publicId: json.public_id });
      } else {
        reject(new Error(json?.error?.message ?? "Upload failed. Try again."));
      }
    };
    xhr.onerror = () =>
      reject(new Error("Upload failed. Check your connection."));
    xhr.onabort = () =>
      reject(new DOMException("Upload cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}
