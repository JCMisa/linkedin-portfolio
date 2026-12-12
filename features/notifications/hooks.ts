"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import { markAllNotificationsRead, markNotificationRead } from "./actions";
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

  /** On opening: refreshes without marking unread items read. */
  const open = () => {
    void query.refetch();
  };

  /** Marks a single notification read optimistically. */
  const markRead = async (notificationId: string) => {
    const current = queryClient.getQueryData<Notifications>(queryKey);
    const target = current?.items.find((item) => item.id === notificationId);
    if (current && !target?.unread) return;

    queryClient.setQueryData<Notifications>(queryKey, (prev) => {
      if (!prev) return prev;
      const items = prev.items.map((item) =>
        item.id === notificationId ? { ...item, unread: false } : item,
      );
      return { items, unread: items.filter((item) => item.unread).length };
    });

    const result = await markNotificationRead({ notificationId });
    if (!result?.data) await queryClient.invalidateQueries({ queryKey });
  };

  /** Marks every current notification read optimistically. */
  const markAllRead = async () => {
    const current = queryClient.getQueryData<Notifications>(queryKey);
    if (current && !current.unread) return;

    queryClient.setQueryData<Notifications>(queryKey, (prev) =>
      prev
        ? {
            items: prev.items.map((item) => ({ ...item, unread: false })),
            unread: 0,
          }
        : prev,
    );

    const result = await markAllNotificationsRead();
    if (!result?.data) await queryClient.invalidateQueries({ queryKey });
  };

  return { ...query, open, markRead, markAllRead };
}
