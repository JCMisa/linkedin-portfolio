"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import { markNotificationsSeen } from "./actions";
import { NOTIFICATIONS_REFRESH_MS } from "./constants";
import type { Notifications } from "./types";

/**
 * The signed-in user's bell: refreshed when they come back to the tab and
 * every two minutes while it's visible (nothing is pushed).
 */
export function useNotifications(clerkId: string | undefined) {
  const queryClient = useQueryClient();
  const queryKey = ["notifications", clerkId];
  const query = useQuery({
    queryKey,
    queryFn: () => fetchJson<Notifications>("/api/notifications"),
    enabled: !!clerkId,
    refetchInterval: NOTIFICATIONS_REFRESH_MS,
    refetchOnWindowFocus: "always",
  });

  /**
   * On opening: loads the latest, then marks it seen. The badge clears at
   * once; the new rows stay tinted until the next refresh.
   */
  const open = async () => {
    const { data } = await query.refetch();
    if (!data?.unread) return;
    queryClient.setQueryData<Notifications>(
      queryKey,
      (current) => current && { ...current, unread: 0 },
    );
    const result = await markNotificationsSeen();
    // Not saved: show the real count again
    if (!result?.data) await queryClient.invalidateQueries({ queryKey });
  };

  return { ...query, open };
}
