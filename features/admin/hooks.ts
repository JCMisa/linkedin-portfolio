"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { ChatbotOutcomeFilter, MemberTab } from "./constants";

/** TanStack keys of the admin lists' later batches (see AdminLists.tsx). */
export const adminKeys = {
  all: ["admin"] as const,
  members: (q: string, filter: string) => ["admin", "members", q, filter],
  memberActivity: (userId: number, tab: MemberTab) =>
    ["admin", "member-activity", userId, tab] as const,
  comments: (q: string) => ["admin", "comments", q],
  hiddenComments: ["admin", "hidden-comments"] as const,
  inbox: (status: string, type: string) => ["admin", "inbox", status, type],
  feedback: (status: string) => ["admin", "feedback", status],
  activity: (kind: string) => ["admin", "activity", kind],
  chatbot: (outcome: ChatbotOutcomeFilter) =>
    ["admin", "chatbot", outcome] as const,
};

/**
 * After an admin change: re-render the page (first batch, counts, badges)
 * and refetch the batches loaded while scrolling, which the page refresh
 * doesn't touch.
 */
export function useRefreshAdmin() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return () => {
    router.refresh();
    void queryClient.invalidateQueries({ queryKey: adminKeys.all });
  };
}
