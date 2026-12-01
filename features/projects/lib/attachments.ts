/**
 * Checks for comment attachments sent by the browser. Pure functions (no
 * server imports) so they can be unit tested; the actions run them before
 * anything is saved. They reject anything that isn't exactly one of ours: a
 * Cloudinary image in our cloud's jcm/comments/ folder, or a GIPHY media URL.
 */

/** Cloudinary folder for comment images (signed server-side). */
export const COMMENT_IMAGE_FOLDER = "jcm/comments";
/** Formats Cloudinary accepts for comment images (no SVG: it can carry script). */
export const COMMENT_IMAGE_FORMATS = ["jpg", "jpeg", "png", "webp"] as const;

export type CommentImage = { imageUrl: string; imagePublicId: string };
export type CommentGif = { gifUrl: string; gifId: string };

const PUBLIC_ID = new RegExp(`^${COMMENT_IMAGE_FOLDER}/[A-Za-z0-9_-]{1,100}$`);
const IMAGE_PATH = new RegExp(
  String.raw`^/([^/]+)/image/upload/(?:v\d+/)?(${COMMENT_IMAGE_FOLDER}/[A-Za-z0-9_-]{1,100})\.(${COMMENT_IMAGE_FORMATS.join("|")})$`,
);

function strictUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.port) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

/**
 * A comment image the browser says it uploaded: its URL must be a plain
 * delivery URL in our cloud's jcm/comments/ folder for the same public id.
 * (The action also asks Cloudinary that it exists and its size.)
 */
export function parseCommentImage(
  input: { url: string; publicId: string },
  cloudName: string,
): CommentImage | null {
  const url = strictUrl(input.url);
  if (!url || url.hostname !== "res.cloudinary.com" || url.search || url.hash) {
    return null;
  }
  const match = url.pathname.match(IMAGE_PATH);
  if (!match || match[1] !== cloudName || match[2] !== input.publicId) {
    return null;
  }
  if (!PUBLIC_ID.test(input.publicId)) return null;
  return { imageUrl: url.href, imagePublicId: input.publicId };
}

/** GIPHY's media hosts: media.giphy.com, media0–4.giphy.com, … */
const GIPHY_MEDIA_HOST = /^media\d*\.giphy\.com$/;
const GIF_ID = /^[A-Za-z0-9]{1,64}$/;

/**
 * A GIF picked from GIPHY. Only GIPHY's media hosts are accepted, and the
 * path must contain the GIF's id. The query string (tracking ids) is
 * dropped, so the stored URL is the same for everyone.
 */
export function parseGif(input: {
  id: string;
  url: string;
}): CommentGif | null {
  if (!GIF_ID.test(input.id)) return null;
  const url = strictUrl(input.url);
  if (!url || !GIPHY_MEDIA_HOST.test(url.hostname) || url.hash) return null;
  const parts = url.pathname.split("/");
  if (parts[1] !== "media" || !parts.includes(input.id)) return null;
  if (!/\.(gif|webp)$/.test(url.pathname)) return null;
  return { gifUrl: `${url.origin}${url.pathname}`, gifId: input.id };
}
