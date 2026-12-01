"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchJson } from "@/lib/fetch-json";

export type CertificatesPage = {
  items: CertificateType[];
  nextCursor: string | null;
};

export const certificateKeys = {
  all: ["certificates"] as const,
  /** Batches after a given first page (its cursor changes when data does). */
  after: (cursor: string | null) => ["certificates", "after", cursor] as const,
};

/** JSON turns Dates into strings; restore them. */
const withDates = (c: CertificateType): CertificateType => ({
  ...c,
  acquiredDate: c.acquiredDate ? new Date(c.acquiredDate) : null,
  createdAt: new Date(c.createdAt),
  updatedAt: new Date(c.updatedAt),
});

/**
 * /certificates: the first page comes from the static page, later batches
 * load as the user scrolls. The query only covers the batches AFTER the
 * first page and starts on the first scroll, so the prerendered page never
 * renders a query holding data (that reads Date.now() and fails prerender).
 *
 * Returns every certificate shown so far and a `list` object for <ListEnd>.
 */
export function useCertificatesList(firstPage: CertificatesPage) {
  const [started, setStarted] = useState(false);
  const query = useInfiniteQuery({
    queryKey: certificateKeys.after(firstPage.nextCursor),
    queryFn: async ({ pageParam }) => {
      const page = await fetchJson<CertificatesPage>(
        `/api/certificates?cursor=${encodeURIComponent(pageParam)}`,
      );
      return { ...page, items: page.items.map(withDates) };
    },
    initialPageParam: firstPage.nextCursor ?? "",
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: started && !!firstPage.nextCursor,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });

  // Cached batches still show after Next drops the page and it re-renders
  const loaded = !!query.data;
  const list = {
    hasNextPage: loaded ? query.hasNextPage : !!firstPage.nextCursor,
    isFetchingNextPage: loaded ? query.isFetchingNextPage : query.isFetching,
    isFetchNextPageError: loaded ? query.isFetchNextPageError : query.isError,
    fetchNextPage: () => {
      if (loaded) return query.fetchNextPage();
      if (started) return query.refetch();
      setStarted(true);
    },
  };

  return {
    certificates: [
      ...firstPage.items,
      ...(query.data?.pages.flatMap((page) => page.items) ?? []),
    ],
    list,
    batches: 1 + (query.data?.pages.length ?? 0),
  };
}
