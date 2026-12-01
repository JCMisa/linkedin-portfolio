"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import type { SearchItem } from "./constants";

/** The content search index, fetched the first time the search opens. */
export function useSearchIndex(enabled: boolean) {
  return useQuery({
    queryKey: ["search-index"],
    queryFn: () =>
      fetchJson<SearchItem[]>("/api/search", { timeoutMs: 10_000 }),
    enabled,
    staleTime: 5 * 60_000,
  });
}
