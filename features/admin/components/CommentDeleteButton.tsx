"use client";

import { useState, useTransition } from "react";
import { useRefreshAdmin } from "../hooks";
import { useQueryClient } from "@tanstack/react-query";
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
import { deleteComment } from "@/features/projects/actions/comments";
import { getActionError } from "@/lib/action-result";

/**
 * Removes any visitor's comment after a confirmation (no undo). The action
 * itself allows only the author or the owner.
 */
export function CommentDeleteButton({
  commentId,
  name,
}: {
  commentId: string;
  name: string;
}) {
  const refreshAdmin = useRefreshAdmin();
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const remove = () =>
    startTransition(async () => {
      const error = getActionError(await deleteComment({ commentId }));
      if (error) {
        toast.error(error);
        return;
      }
      toast.success("Comment deleted.");
      // This browser may still hold the project's comments and feed counts
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      refreshAdmin();
    });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={isPending}
          aria-label={`Delete comment by ${name}`}
          className="text-muted-foreground hover:text-destructive"
        >
          {isPending ? (
            <LoaderCircleIcon className="animate-spin" />
          ) : (
            <Trash2Icon />
          )}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this comment by {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            It&apos;s removed from the project for everyone. This can&apos;t be
            undone.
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
