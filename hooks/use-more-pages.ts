"use client";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";

export type Page<T> = { items: T[]; nextCursor: string | null };

/**
 * A server-rendered first page plus the batches after it, loaded as the user
 * scrolls. Render `items` and pass `list` to <ListEnd>.
 *
 * - Nothing is fetched until the first scroll trigger, so a prerendered page
 *   never renders a query holding data (that reads Date.now() during render
 *   and fails the prerender).
 * - The key includes the first page's cursor. When a server refresh changes
 *   the first page (an item was approved, deleted, moved to another tab), the
 *   later batches reload from the new cursor. The old ones stay on screen
 *   meanwhile (no jump), and items are de-duplicated by `itemKey`.
 * - Mutations that change items in later batches invalidate `queryKey`.
 */
export function useMorePages<T>({
  queryKey,
  firstPage,
  itemKey,
  fetchPage,
  staleTime,
  gcTime,
}: {
  queryKey: readonly unknown[];
  firstPage: Page<T>;
  itemKey: (item: T) => string;
  fetchPage: (cursor: string) => Promise<Page<T>>;
  staleTime?: number;
  gcTime?: number;
}) {
  const firstCursor = firstPage.nextCursor;
  const listKey = JSON.stringify(queryKey);
  const [started, setStarted] = useState(false);
  const query = useInfiniteQuery({
    queryKey: [...queryKey, firstCursor],
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: firstCursor ?? "",
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: started && !!firstCursor,
    // Only the same list (other filters never borrow these batches)
    placeholderData: (previous, previousQuery) =>
      previousQuery &&
      JSON.stringify(previousQuery.queryKey.slice(0, -1)) === listKey
        ? keepPreviousData(previous)
        : undefined,
    staleTime,
    gcTime,
  });

  const later = firstCursor
    ? (query.data?.pages.flatMap((page) => page.items) ?? [])
    : [];
  const seen = new Set<string>();
  const items = [...firstPage.items, ...later].filter((item) => {
    const key = itemKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Batches cached earlier still show after Next re-renders the page
  const loaded = !!query.data && !query.isPlaceholderData;
  const list = {
    hasNextPage: loaded ? query.hasNextPage : !!firstCursor,
    // Reloading after a refresh counts as loading: no new triggers meanwhile
    isFetchingNextPage: loaded ? query.isFetchingNextPage : query.isFetching,
    isFetchNextPageError: loaded ? query.isFetchNextPageError : query.isError,
    fetchNextPage: () => {
      if (loaded) return query.fetchNextPage();
      if (started) return query.refetch();
      setStarted(true);
    },
  };

  return {
    /** The first page and every batch loaded after it. */
    items,
    list,
    /** Batches shown, the first page included. */
    batches: 1 + (loaded ? (query.data?.pages.length ?? 0) : 0),
  };
}
