"use client";

import { useUser } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "@/lib/auth";
import { fetchJson } from "@/lib/fetch-json";

export const userKeys = {
  me: (clerkId: string | null | undefined) => ["users", "me", clerkId] as const,
};

/** The signed-in user's DB record (null when signed out). */
export function useCurrentUser() {
  const { user, isLoaded } = useUser();
  const query = useQuery({
    queryKey: userKeys.me(user?.id),
    queryFn: () => fetchJson<Viewer | null>("/api/users"),
    enabled: isLoaded && !!user,
  });

  return {
    ...query,
    user: user ? (query.data ?? null) : null,
    // Decided on the server (OWNER_CLERK_USER_ID); UI gating only
    isAdmin: !!user && !!query.data?.isOwner,
    isLoading: !isLoaded || (!!user && query.isLoading),
  };
}
