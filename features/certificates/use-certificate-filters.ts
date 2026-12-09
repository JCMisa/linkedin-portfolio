"use client";

import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";

export const certificateFilterParsers = {
  q: parseAsString.withDefault(""),
  year: parseAsInteger,
};

/**
 * Certificate search + year live in the URL (?q=…&year=…), so chart clicks
 * and shared links stay synced with the certificates grid.
 */
export function useCertificateFilters() {
  const [{ q, year }, setFilters] = useQueryStates(certificateFilterParsers, {
    history: "replace",
  });

  return {
    search: q,
    year,
    setSearch: (value: string) => setFilters({ q: value || null }),
    setYear: (value: number | null) => setFilters({ year: value }),
    reset: () => setFilters(null),
  };
}
