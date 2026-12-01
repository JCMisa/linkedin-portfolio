"use client";

import { useEffect, useEffectEvent, useState } from "react";

/**
 * Infinite scroll trigger. Attach the returned ref to an element below the
 * last item; `onLoadMore` runs once it comes within `rootMargin` of the
 * viewport, so the next batch usually arrives before the user reaches it.
 *
 * Pass `enabled: false` while a page is loading, after an error (show a retry
 * instead) or when nothing is left. Re-enabling it observes again, so a
 * short batch that leaves the trigger on screen loads the next one too.
 */
export function useInfiniteScroll<T extends Element = HTMLDivElement>({
  enabled,
  onLoadMore,
  rootMargin = "800px 0px",
}: {
  enabled: boolean;
  onLoadMore: () => void;
  rootMargin?: string;
}) {
  const [node, setNode] = useState<T | null>(null);
  const loadMore = useEffectEvent(onLoadMore);

  useEffect(() => {
    if (!node || !enabled) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) loadMore();
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, enabled, rootMargin]);

  return setNode;
}
