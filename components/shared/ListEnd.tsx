"use client";

import { RotateCwIcon } from "lucide-react";
import Loader from "@/components/shared/Loader";
import { Button } from "@/components/ui/button";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";

/**
 * The bottom of an infinitely scrolling list: an invisible trigger that
 * loads the next batch ahead of time, the logo loader while it loads, a retry
 * button if it fails, and an end line once everything is shown.
 *
 * Works with TanStack's useInfiniteQuery:
 *   <ListEnd query={feed} itemCount={items.length} noun="projects" />
 */
export function ListEnd({
  query,
  itemCount,
  noun,
  showEnd = true,
  paused = false,
}: {
  query: {
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    isFetchNextPageError: boolean;
    fetchNextPage: () => unknown;
  };
  /** Items shown so far (announced to screen readers as batches arrive). */
  itemCount: number;
  /** Plural name of the items, e.g. "projects". */
  noun: string;
  /** Show "You're all caught up" when nothing is left. */
  showEnd?: boolean;
  /** Don't load more (e.g. while new filters are loading). */
  paused?: boolean;
}) {
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError } = query;
  const triggerRef = useInfiniteScroll({
    enabled:
      hasNextPage && !isFetchingNextPage && !isFetchNextPageError && !paused,
    onLoadMore: () => query.fetchNextPage(),
  });

  return (
    <div className="flex w-full flex-col items-center">
      {/* Changes are read out, so screen reader users know more arrived */}
      <p aria-live="polite" className="sr-only">
        {itemCount} {noun} shown{hasNextPage ? "" : ", that's all of them"}
      </p>

      {hasNextPage && <div ref={triggerRef} aria-hidden className="h-px" />}

      {isFetchingNextPage ? (
        <Loader variant="inline" label={`Loading more ${noun}…`} />
      ) : isFetchNextPageError ? (
        <div className="flex flex-col items-center gap-2 py-4 text-sm text-muted-foreground">
          <p>Couldn&apos;t load more {noun}.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => query.fetchNextPage()}
          >
            <RotateCwIcon /> Try again
          </Button>
        </div>
      ) : (
        !hasNextPage &&
        showEnd && (
          <div className="flex w-full items-center gap-3 py-4 text-sm text-muted-foreground">
            <span aria-hidden className="h-px flex-1 bg-border" />
            You&apos;re all caught up
            <span aria-hidden className="h-px flex-1 bg-border" />
          </div>
        )
      )}
    </div>
  );
}
