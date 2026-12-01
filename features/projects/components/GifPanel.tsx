"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { SearchIcon } from "lucide-react";
import { useState } from "react";
import { ListEnd } from "@/components/shared/ListEnd";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounce } from "@/hooks/use-debounce";
import { fetchJson, HttpError } from "@/lib/fetch-json";
import { normalizeGifQuery } from "../constants";

export type PickedGif = {
  id: string;
  title: string;
  previewUrl: string;
  url: string;
  width: number;
  height: number;
};
type GifPage = { items: PickedGif[]; nextOffset: number | null };

/**
 * The composer's GIF picker (loaded on first open): trending GIFs, or a
 * search, in a two-column grid that loads more as it scrolls. Results come
 * from our /api/gifs route, never straight from GIPHY.
 */
export default function GifPanel({
  onPick,
}: {
  onPick: (gif: PickedGif) => void;
}) {
  const [search, setSearch] = useState("");
  const q = useDebounce(normalizeGifQuery(search), 350);
  // Each search is fetched once per 30 minutes in this browser: searching
  // it again (or reopening the picker) uses what's already loaded
  const gifs = useInfiniteQuery({
    queryKey: ["gifs", q],
    queryFn: ({ pageParam }) =>
      fetchJson<GifPage>(
        `/api/gifs?${new URLSearchParams({ q, offset: String(pageParam) })}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset ?? undefined,
    staleTime: 30 * 60_000,
    gcTime: 30 * 60_000,
    retry: (count, error) =>
      count < 1 && !(error instanceof HttpError && error.status < 500),
  });
  const items = gifs.data?.pages.flatMap((page) => page.items) ?? [];
  const error =
    gifs.error instanceof HttpError
      ? ((gifs.error.body as { error?: string } | null)?.error ??
        "Couldn't load GIFs.")
      : "Couldn't load GIFs.";

  return (
    <div className="flex h-96 w-[min(20rem,calc(100vw-2rem))] flex-col">
      <div className="relative p-2">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-5 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search GIFs"
          aria-label="Search GIFs"
          maxLength={50}
          autoFocus
          className="h-9 w-full rounded-full border border-input bg-transparent pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-foreground/60"
        />
      </div>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-2">
        {gifs.isPending ? (
          <div className="columns-2 gap-1.5" aria-busy>
            {[120, 90, 150, 100, 130, 80].map((h, i) => (
              <Skeleton
                key={i}
                className="mb-1.5 w-full rounded-md"
                style={{ height: h }}
              />
            ))}
          </div>
        ) : gifs.isError && items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {error}
          </p>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No GIFs found.
          </p>
        ) : (
          <>
            <ul aria-label="GIFs" className="columns-2 gap-1.5">
              {items.map((gif) => (
                <li key={gif.id} className="mb-1.5 break-inside-avoid">
                  <button
                    type="button"
                    onClick={() => onPick(gif)}
                    aria-label={gif.title}
                    className="block w-full cursor-pointer overflow-hidden rounded-md bg-muted focus-visible:-outline-offset-2"
                  >
                    {/* GIPHY's own small rendition; animated, so no optimizer */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={gif.previewUrl}
                      alt=""
                      width={gif.width}
                      height={gif.height}
                      loading="lazy"
                      className="h-auto w-full"
                    />
                  </button>
                </li>
              ))}
            </ul>
            <ListEnd
              query={gifs}
              itemCount={items.length}
              noun="GIFs"
              showEnd={false}
            />
          </>
        )}
      </div>

      <p className="border-t px-3 py-1.5 text-right text-[11px] font-semibold tracking-wide text-muted-foreground">
        Powered by GIPHY
      </p>
    </div>
  );
}
