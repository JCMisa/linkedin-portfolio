"use client";

import { useUser } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import type { OwnChatLog } from "./queries";

export const chatKeys = {
  all: ["chat", "history"] as const,
  history: (clerkId: string | undefined) =>
    ["chat", "history", clerkId] as const,
};

/** The signed-in user's own saved chatbot questions, newest first. */
export function useMyChatLogs(serverData?: OwnChatLog[]) {
  const { user, isLoaded } = useUser();
  const query = useQuery({
    queryKey: chatKeys.history(user?.id),
    queryFn: async () =>
      (await fetchJson<OwnChatLog[]>("/api/chat/history")).map((item) => ({
        ...item,
        createdAt: new Date(item.createdAt),
      })),
    enabled: isLoaded && !!user,
  });

  return {
    ...query,
    logs: query.data ?? serverData ?? [],
  };
}
