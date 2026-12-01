/** Public share URLs of the networks in the share menu (no SDKs). */
import type { ShareChannel } from "../constants";

export type LinkChannel = Exclude<ShareChannel, "copy" | "native">;

export const shareText = (title: string) => `Check out this project: ${title}`;

export function shareLinks(
  url: string,
  title: string,
): Record<LinkChannel, string> {
  const u = encodeURIComponent(url);
  const text = encodeURIComponent(shareText(title));
  return {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    x: `https://x.com/intent/post?url=${u}&text=${text}`,
    whatsapp: `https://wa.me/?text=${text}%20${u}`,
    telegram: `https://t.me/share/url?url=${u}&text=${text}`,
    email: `mailto:?subject=${encodeURIComponent(title)}&body=${text}%0A%0A${u}`,
  };
}
