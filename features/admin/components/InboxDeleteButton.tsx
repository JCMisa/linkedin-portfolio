"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useRefreshAdmin } from "../hooks";
import { LoaderCircleIcon, Trash2Icon } from "lucide-react";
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { deleteConcern } from "@/features/concerns/actions";
import { deleteInquiry } from "@/features/contact/actions";
import { getActionError } from "@/lib/action-result";
import type { InboxSource } from "../constants";

/**
 * Permanently deletes one inbox item after a confirmation (no undo). The
 * server re-checks that the caller is the owner (adminActionClient).
 */
export function InboxDeleteButton({
  source,
  id,
  name,
  backHref,
}: {
  source: InboxSource;
  id: string;
  name: string;
  /** The list with the current filters, shown after deleting. */
  backHref: string;
}) {
  const router = useRouter();
  const refreshAdmin = useRefreshAdmin();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const voice = source === "voice";

  const remove = () =>
    startTransition(async () => {
      const action = voice ? deleteInquiry : deleteConcern;
      const error = getActionError(await action({ id }));
      if (error) {
        toast.error(error);
        return;
      }
      toast.success(voice ? "Voice call deleted." : "Message deleted.");
      router.replace(backHref, { scroll: false });
      refreshAdmin();
    });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isPending}
          className="text-destructive hover:text-destructive"
        >
          {isPending ? (
            <LoaderCircleIcon className="animate-spin" />
          ) : (
            <Trash2Icon />
          )}
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Delete this {voice ? "voice call" : "message"} from {name}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {voice
              ? "The summary and transcript are removed for good. Their used call credit isn't returned."
              : "It's removed for you and from the sender's list on the contact page."}{" "}
            This can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={remove}
            className={buttonVariants({ variant: "destructive" })}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
