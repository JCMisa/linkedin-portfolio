"use client";

import { useMorePages, type Page } from "@/hooks/use-more-pages";
import { fetchJson } from "@/lib/fetch-json";

export type CertificatesPage = Page<CertificateType>;

export const certificateKeys = {
  all: ["certificates"] as const,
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
 * load from /api/certificates as the user scrolls.
 */
export function useCertificatesList(firstPage: CertificatesPage) {
  const more = useMorePages({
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
  return {
    certificates: more.items,
    list: more.list,
    batches: more.batches,
  };
}
