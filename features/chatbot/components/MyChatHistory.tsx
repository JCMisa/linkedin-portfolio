"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { MessageSquareIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getActionError } from "@/lib/action-result";
import { cn } from "@/lib/utils";
import { clearChatHistory, deleteChatLog } from "../actions";
import { CHAT_OUTCOME_LABELS, type ChatOutcome } from "../constants";
import { chatKeys, useMyChatLogs } from "../hooks";
import type { OwnChatLog } from "../queries";

const OUTCOME_STYLE: Record<ChatOutcome, string> = {
  answered: "bg-success/15 text-success",
  refused: "bg-secondary text-secondary-foreground",
  rate_limited: "bg-primary-soft text-primary",
  error: "bg-destructive/15 text-destructive",
};

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** The signed-in member's saved chatbot questions, with delete and clear-all controls. */
export function MyChatHistory({ initialLogs }: { initialLogs: OwnChatLog[] }) {
  const router = useRouter();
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
    router.refresh();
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
                        <span
                          className={cn(
                            "inline-block rounded-full px-2 py-0.5 font-semibold sm:hidden",
                            OUTCOME_STYLE[item.outcome],
                          )}
                        >
                          {CHAT_OUTCOME_LABELS[item.outcome]}
                        </span>
                        <span>{dateFormat.format(askedAt)}</span>
                      </p>
                    </td>
                    <td className="hidden px-3 py-3 sm:table-cell">
                      <span
                        className={cn(
                          "inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
                          OUTCOME_STYLE[item.outcome],
                        )}
                      >
                        {CHAT_OUTCOME_LABELS[item.outcome]}
                      </span>
                    </td>
                    <td className="hidden px-3 py-3 whitespace-nowrap text-muted-foreground md:table-cell">
                      {dateFormat.format(askedAt)}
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

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this chatbot question?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be removed for you and for John. This can&apos;t be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteOne}
              disabled={busy}
              className={buttonVariants({ variant: "destructive" })}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmClearAll} onOpenChange={setConfirmClearAll}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear all chatbot questions?</AlertDialogTitle>
            <AlertDialogDescription>
              All of your saved JCM AI questions will be deleted for you and for
              John. Your daily question limit won&apos;t reset. This can&apos;t
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleClearAll}
              disabled={busy}
              className={buttonVariants({ variant: "destructive" })}
            >
              Clear all
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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
