"use client";

import { useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";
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
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getActionError } from "@/lib/action-result";
import { cn } from "@/lib/utils";
import { deleteMyConcern } from "../actions";
import {
  CONCERN_STATUS_COPY,
  topicLabel,
  type ConcernStatus,
} from "../constants";
import { useMyConcerns } from "../hooks";

const STATUS_STYLE: Record<ConcernStatus, string> = {
  new: "bg-secondary text-secondary-foreground",
  in_progress: "bg-primary-soft text-primary",
  resolved: "bg-success/15 text-success",
};

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** The signed-in visitor's sent messages with their status. */
export function MyConcerns() {
  const { isSignedIn } = useUser();
  const queryClient = useQueryClient();
  const { data, isLoading } = useMyConcerns();
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  if (!isSignedIn) return null;
  if (!isLoading && (!data || data.length === 0)) return null;

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const error = getActionError(await deleteMyConcern({ id: pendingDelete }));
    setPendingDelete(null);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Message deleted.");
    await queryClient.invalidateQueries({ queryKey: ["concerns", "mine"] });
  };

  return (
    <section
      aria-labelledby="my-concerns-heading"
      className="space-y-4 rounded-lg border bg-card p-5 sm:p-6"
    >
      <div>
        <h2 id="my-concerns-heading" className="text-base font-semibold">
          Your messages
        </h2>
        <p className="text-sm text-muted-foreground">
          Only you can see this list. The status updates as John works on it.
        </p>
      </div>
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : (
        <div className="-mx-5 overflow-x-auto sm:-mx-6">
          <table className="w-full text-sm">
            <caption className="sr-only">
              Messages you sent, with their status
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
                <tr key={concern.id} className="align-middle">
                  <td className="max-w-0 px-5 py-3 sm:px-6">
                    <p className="truncate font-semibold">{concern.subject}</p>
                    <p className="truncate text-xs text-muted-foreground md:hidden">
                      {topicLabel(concern.topic)} ·{" "}
                      {dateFormat.format(concern.createdAt)}
                    </p>
                  </td>
                  <td className="hidden px-3 py-3 whitespace-nowrap text-muted-foreground md:table-cell">
                    {topicLabel(concern.topic)}
                  </td>
                  <td className="hidden px-3 py-3 whitespace-nowrap text-muted-foreground md:table-cell">
                    {dateFormat.format(concern.createdAt)}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={cn(
                        "inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
                        STATUS_STYLE[concern.status],
                      )}
                    >
                      {CONCERN_STATUS_COPY[concern.status]}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-destructive"
                      onClick={() => setPendingDelete(concern.id)}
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

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this message?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be removed for you and for John. This can&apos;t be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
