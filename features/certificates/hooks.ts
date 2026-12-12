"use client";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useMorePages, type Page } from "@/hooks/use-more-pages";
import { fetchJson } from "@/lib/fetch-json";

export type CertificatesPage = Page<CertificateType> & {
  total?: number | null;
};

type CertificateFilters = {
  q?: string;
  year?: number | null;
};

export const certificateKeys = {
  all: ["certificates"] as const,
  filtered: (f: CertificateFilters) =>
    ["certificates", "filtered", f.q ?? "", f.year ?? null] as const,
};

/** JSON turns Dates into strings; restore them. */
const withDates = (c: CertificateType): CertificateType => ({
  ...c,
  acquiredDate: c.acquiredDate ? new Date(c.acquiredDate) : null,
  createdAt: new Date(c.createdAt),
  updatedAt: new Date(c.updatedAt),
});

function toSearchParams(f: CertificateFilters & { cursor?: string }) {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.year) p.set("year", String(f.year));
  if (f.cursor) p.set("cursor", f.cursor);
  return p.toString();
}

/**
 * /certificates: when unfiltered, the first page comes from the static page
 * and later batches load as the user scrolls (`useMorePages`). When `q` or
 * `year` is set, fetches matching batches from `/api/certificates`.
 */
export function useCertificatesList(
  firstPage: CertificatesPage,
  filters: CertificateFilters = {},
) {
  const q = filters.q?.trim() ?? "";
  const year = filters.year ?? null;
  const isFiltered = Boolean(q || year);

  const unfiltered = useMorePages({
    queryKey: certificateKeys.all,
    firstPage,
    itemKey: (certificate) => certificate.id,
    fetchPage: async (cursor) => {
      const page = await fetchJson<CertificatesPage>(
        `/api/certificates?cursor=${encodeURIComponent(cursor)}`,
      );
      return { ...page, items: page.items.map(withDates) };
    },
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });

  const filteredQuery = useInfiniteQuery({
    queryKey: certificateKeys.filtered({ q, year }),
    queryFn: async ({ pageParam }) => {
      const page = await fetchJson<CertificatesPage>(
        `/api/certificates?${toSearchParams({ q, year, cursor: pageParam })}`,
      );
      return { ...page, items: page.items.map(withDates) };
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: isFiltered,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });

  if (!isFiltered) {
    return {
      certificates: unfiltered.items,
      total: firstPage.total ?? unfiltered.items.length,
      list: unfiltered.list,
      batches: unfiltered.batches,
      isLoading: false,
      isUpdating: false,
      isError: false,
      refetch: () => Promise.resolve(),
    };
  }

  const pages = filteredQuery.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  return {
    certificates: items,
    total: pages[0]?.total ?? items.length,
    list: filteredQuery,
    batches: pages.length,
    isLoading: filteredQuery.isPending,
    isUpdating: filteredQuery.isPlaceholderData && filteredQuery.isFetching,
    isError: filteredQuery.isError,
    refetch: () => filteredQuery.refetch(),
  };
}
