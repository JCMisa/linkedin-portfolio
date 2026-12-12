"use client";

import { useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { BotIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { StatusPill, type StatusTone } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { formatShortDate } from "@/lib/time";
import { Skeleton } from "@/components/ui/skeleton";
import { getActionError } from "@/lib/action-result";
import { deleteMyInquiry } from "@/features/contact/actions";
import { deleteMyConcern } from "../actions";
import {
  CONCERN_STATUS_COPY,
  topicLabel,
  type ConcernStatus,
} from "../constants";
import { useMyConcerns } from "../hooks";
import type { OwnConcern } from "../queries";

const STATUS_TONE: Record<ConcernStatus, StatusTone> = {
  new: "secondary",
  in_progress: "primary",
  resolved: "success",
};
const labelOf = (item: OwnConcern) =>
  item.topic ? topicLabel(item.topic) : "Voice call";

/** The signed-in visitor's own messages and voice calls, with their status. */
export function MyConcerns() {
  const { isSignedIn } = useUser();
  const queryClient = useQueryClient();
  const { data, isLoading } = useMyConcerns();
  const [pendingDelete, setPendingDelete] = useState<OwnConcern | null>(null);

  if (!isSignedIn) return null;
  if (!isLoading && (!data || data.length === 0)) return null;

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const { kind, id } = pendingDelete;
    const action = kind === "call" ? deleteMyInquiry : deleteMyConcern;
    const error = getActionError(await action({ id }));
    setPendingDelete(null);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success(kind === "call" ? "Call deleted." : "Message deleted.");
    await queryClient.invalidateQueries({ queryKey: ["concerns", "mine"] });
  };

  return (
    <section
      aria-labelledby="my-concerns-heading"
      className="space-y-4 rounded-lg bg-card p-5 sm:p-6"
    >
      <div>
        <h2 id="my-concerns-heading" className="text-base font-semibold">
          Your messages and calls
        </h2>
        <p className="text-sm text-muted-foreground">
          Only you and John can see these. The status updates as he works on
          them, and you can delete any of them.
        </p>
      </div>
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : (
        <div data-drag-scroll className="-mx-5 overflow-x-auto sm:-mx-6">
          <table className="w-full text-sm">
            <caption className="sr-only">
              Messages and calls you sent, with their status
            </caption>
            <thead className="border-y bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-5 py-2 font-medium sm:px-6">
                  Subject
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2 font-medium md:table-cell"
                >
                  Topic
                </th>
                <th
                  scope="col"
                  className="hidden px-3 py-2 font-medium md:table-cell"
                >
                  Sent
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Status
                </th>
                <th scope="col" className="w-12 px-3 py-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data!.map((concern) => (
                <tr
                  key={`${concern.kind}-${concern.id}`}
                  className="align-middle"
                >
                  <td className="max-w-0 px-5 py-3 sm:px-6">
                    <p className="flex items-center gap-1.5 font-semibold">
                      {concern.kind === "call" && (
                        <BotIcon
                          className="size-3.5 shrink-0 text-muted-foreground"
                          aria-hidden
                        />
                      )}
                      <span className="truncate">{concern.subject}</span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground md:hidden">
                      {labelOf(concern)} · {formatShortDate(concern.createdAt)}
                    </p>
                  </td>
                  <td className="hidden px-3 py-3 whitespace-nowrap text-muted-foreground md:table-cell">
                    {labelOf(concern)}
                  </td>
                  <td className="hidden px-3 py-3 whitespace-nowrap text-muted-foreground md:table-cell">
                    {formatShortDate(concern.createdAt)}
                  </td>
                  <td className="px-3 py-3">
                    <StatusPill tone={STATUS_TONE[concern.status]}>
                      {CONCERN_STATUS_COPY[concern.status]}
                    </StatusPill>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-destructive"
                      onClick={() => setPendingDelete(concern)}
                      aria-label={`Delete "${concern.subject}"`}
                    >
                      <Trash2Icon />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete this ${pendingDelete?.kind === "call" ? "call" : "message"}?`}
        description={`${
          pendingDelete?.kind === "call"
            ? "The summary and transcript are removed for you and for John. The call you used isn't given back."
            : "It will be removed for you and for John."
        } This can't be undone.`}
        onConfirm={confirmDelete}
      />
    </section>
  );
}
