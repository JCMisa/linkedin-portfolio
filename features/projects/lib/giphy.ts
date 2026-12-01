import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { env } from "@/lib/env";
import { parseGif } from "./attachments";

/** What the GIF picker gets for each result (nothing else from GIPHY). */
export type GifResult = {
  id: string;
  title: string;
  /** Small, for the picker grid. */
  previewUrl: string;
  /** What the comment shows (200px tall). */
  url: string;
  width: number;
  height: number;
};
export type GifPage = { items: GifResult[]; nextOffset: number | null };

const PAGE_SIZE = 24;

type GiphyImage = { url?: string; width?: string; height?: string };
type GiphyResponse = {
  data: {
    id: string;
    title?: string;
    images: Record<string, GiphyImage | undefined>;
  }[];
  pagination: { total_count: number; count: number; offset: number };
};

export const isGiphyConfigured = () => !!env.GIPHY_API_KEY;

/**
 * GIPHY search, or trending when `q` is empty (`q` already normalized, see
 * normalizeGifQuery). Called only from our server (the key never reaches
 * the browser); GIPHY sees the search words and our server, never who is
 * searching.
 *
 * Each search + offset calls GIPHY at most about every 6 hours: the result
 * is kept in Vercel's remote cache, shared by every server instance and
 * visitor. (Plain "use cache" lives in one instance's memory, which on
 * serverless rarely gets reused; the Next docs recommend remote caching for
 * rate-limited APIs like this one.) Only API calls count against the key's
 * quota, not loading the GIF images.
 */
export async function searchGifs(q: string, offset: number): Promise<GifPage> {
  "use cache: remote";
  cacheTag("gifs");
  // Served from cache for 6 hours; refreshed in the background after that,
  // and dropped after a day without use.
  cacheLife({ stale: 60 * 60, revalidate: 6 * 60 * 60, expire: 24 * 60 * 60 });

  if (!env.GIPHY_API_KEY) throw new Error("GIPHY_API_KEY is not set");
  const params = new URLSearchParams({
    api_key: env.GIPHY_API_KEY,
    limit: String(PAGE_SIZE),
    offset: String(offset),
    rating: "pg",
    bundle: "messaging_non_clips",
  });
  if (q) params.set("q", q);
  const endpoint = q ? "search" : "trending";
  const res = await fetch(
    `https://api.giphy.com/v1/gifs/${endpoint}?${params}`,
    {
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!res.ok) throw new Error(`GIPHY answered ${res.status}`);
  const json = (await res.json()) as GiphyResponse;

  const items: GifResult[] = [];
  for (const gif of json.data) {
    const show = gif.images.fixed_height;
    const preview =
      gif.images.fixed_width_downsampled ?? gif.images.fixed_width;
    // Only what we'd also accept when the comment is saved
    if (
      !show?.url ||
      !preview?.url ||
      !parseGif({ id: gif.id, url: show.url })
    ) {
      continue;
    }
    items.push({
      id: gif.id,
      title: gif.title?.trim() || "GIF",
      previewUrl: preview.url,
      url: show.url,
      width: Number(preview.width) || 200,
      height: Number(preview.height) || 200,
    });
  }

  const { total_count, count, offset: at } = json.pagination;
  const next = at + count;
  return {
    items,
    nextOffset: count > 0 && next < Math.min(total_count, 5000) ? next : null,
  };
}
