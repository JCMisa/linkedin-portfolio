"use client";

import { useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { MessageSquareIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusPill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getActionError } from "@/lib/action-result";
import { formatDateTime } from "@/lib/time";
import { clearChatHistory, deleteChatLog } from "../actions";
import { CHAT_OUTCOME_LABELS, CHAT_OUTCOME_TONE } from "../constants";
import { chatKeys, useMyChatLogs } from "../hooks";
import type { OwnChatLog } from "../queries";

/** The signed-in member's saved chatbot questions, with delete and clear-all controls. */
export function MyChatHistory({ initialLogs }: { initialLogs: OwnChatLog[] }) {
  const { user } = useUser();
  const queryClient = useQueryClient();
  const { logs } = useMyChatLogs(initialLogs);
  const [pendingDelete, setPendingDelete] = useState<OwnChatLog | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [busy, setBusy] = useState(false);

  const refreshHistory = async () => {
    await queryClient.invalidateQueries({
      queryKey: chatKeys.history(user?.id),
    });
  };

  const handleDeleteOne = async () => {
    if (!pendingDelete || busy) return;
    setBusy(true);
    const error = getActionError(await deleteChatLog({ id: pendingDelete.id }));
    setBusy(false);
    setPendingDelete(null);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Question deleted.");
    await refreshHistory();
  };

  const handleClearAll = async () => {
    if (busy) return;
    setBusy(true);
    const result = await clearChatHistory();
    const error = getActionError(result);
    setBusy(false);
    setConfirmClearAll(false);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Chatbot history cleared.");
    await refreshHistory();
  };

  return (
    <section
      aria-labelledby="my-chat-history-heading"
      className="space-y-4 rounded-lg bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="my-chat-history-heading" className="text-base font-semibold">
            Your chatbot questions
          </h2>
          <p className="text-sm text-muted-foreground">
            Questions you asked JCM AI. Only you and John see them, and you can
            delete any question or clear everything.
          </p>
        </div>
        {logs.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => setConfirmClearAll(true)}
          >
            <Trash2Icon aria-hidden />
            Clear all
          </Button>
        )}
      </div>

      {logs.length === 0 ? (
        <EmptyState
          size="compact"
          icon={MessageSquareIcon}
          title="No saved questions yet"
          description="Questions you ask JCM AI appear here and can be deleted anytime."
        />
      ) : (
        <div data-drag-scroll className="-mx-5 overflow-x-auto sm:-mx-6">
          <table className="w-full text-sm">
            <caption className="sr-only">
              Questions you asked the AI chatbot, with outcome and date
            </caption>
            <thead className="border-y bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-5 py-2 font-medium sm:px-6">
                  Question
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2 font-medium sm:table-cell"
                >
                  Outcome
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2 font-medium md:table-cell"
                >
                  Asked
                </th>
                <th scope="col" className="w-12 px-3 py-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((item) => {
                const askedAt =
                  item.createdAt instanceof Date
                    ? item.createdAt
                    : new Date(item.createdAt);
                return (
                  <tr key={item.id} className="align-middle">
                    <td className="max-w-0 px-5 py-3 sm:px-6">
                      <p className="line-clamp-2 font-medium wrap-break-word">
                        {item.question}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground md:hidden">
                        <StatusPill
                          tone={CHAT_OUTCOME_TONE[item.outcome]}
                          className="sm:hidden"
                        >
                          {CHAT_OUTCOME_LABELS[item.outcome]}
                        </StatusPill>
                        <span>{formatDateTime(askedAt)}</span>
                      </p>
                    </td>
                    <td className="hidden px-3 py-3 sm:table-cell">
                      <StatusPill tone={CHAT_OUTCOME_TONE[item.outcome]}>
                        {CHAT_OUTCOME_LABELS[item.outcome]}
                      </StatusPill>
                    </td>
                    <td className="hidden px-3 py-3 whitespace-nowrap text-muted-foreground md:table-cell">
                      {formatDateTime(askedAt)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={busy}
                        className="size-8 text-muted-foreground hover:text-destructive"
                        onClick={() => setPendingDelete(item)}
                        aria-label={`Delete question "${item.question.slice(0, 60)}"`}
                      >
                        <Trash2Icon />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        pending={busy}
        pendingLabel="Delete"
        title="Delete this chatbot question?"
        description="It will be removed for you and for John. This can't be undone."
        onConfirm={handleDeleteOne}
      />

      <ConfirmDialog
        open={confirmClearAll}
        onOpenChange={setConfirmClearAll}
        pending={busy}
        confirmLabel="Clear all"
        pendingLabel="Clear all"
        title="Clear all chatbot questions?"
        description="All of your saved JCM AI questions will be deleted for you and for John. Your daily question limit won't reset. This can't be undone."
        onConfirm={handleClearAll}
      />
    </section>
  );
}

/** Loading skeleton matching MyChatHistory inside <Suspense>. */
export function ChatHistorySkeleton() {
  return (
    <div className="space-y-4 rounded-lg bg-card p-5 sm:p-6">
      <div className="space-y-2">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
