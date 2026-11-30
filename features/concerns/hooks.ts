"use client";

import { useUser } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import type { OwnConcern } from "./queries";

export const concernKeys = {
  mine: (clerkId: string | undefined) => ["concerns", "mine", clerkId] as const,
};

/** The signed-in user's own messages, newest first. */
export function useMyConcerns() {
  const { user, isLoaded } = useUser();
  return useQuery({
    queryKey: concernKeys.mine(user?.id),
    queryFn: async () =>
      (await fetchJson<OwnConcern[]>("/api/concerns/mine")).map((c) => ({
        ...c,
        createdAt: new Date(c.createdAt),
      })),
    enabled: isLoaded && !!user,
  });
}
