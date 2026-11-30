"use client";

import { useUser } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import type { OwnFeedback } from "./queries";

export const feedbackKeys = {
  mine: (clerkId: string | undefined) => ["feedback", "mine", clerkId] as const,
};

/** The signed-in user's own feedback entry (null if none or signed out). */
export function useMyFeedback(enabled = true) {
  const { user, isLoaded } = useUser();
  return useQuery({
    queryKey: feedbackKeys.mine(user?.id),
    queryFn: () => fetchJson<OwnFeedback | null>("/api/feedback/mine"),
    enabled: enabled && isLoaded && !!user,
  });
}
