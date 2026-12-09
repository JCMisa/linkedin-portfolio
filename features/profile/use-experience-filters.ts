"use client";

import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

export const EXPERIENCE_STATUSES = ["current"] as const;
export type ExperienceStatusFilter = (typeof EXPERIENCE_STATUSES)[number];

export const experienceFilterParsers = {
  q: parseAsString.withDefault(""),
  status: parseAsStringLiteral(EXPERIENCE_STATUSES),
};

/**
 * Experience search + status live in the URL (?q=…&status=current), so
 * chart clicks and shared links stay synced with the entries list.
 */
export function useExperienceFilters() {
  const [{ q, status }, setFilters] = useQueryStates(experienceFilterParsers, {
    history: "replace",
  });

  return {
    search: q,
    status,
    setSearch: (value: string) => setFilters({ q: value || null }),
    setStatus: (value: ExperienceStatusFilter | null) =>
      setFilters({ status: value }),
    reset: () => setFilters(null),
  };
}
