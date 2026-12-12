"use client";

import { useState, useTransition } from "react";
import { useRefreshAdmin } from "../hooks";
import { useQueryClient } from "@tanstack/react-query";
import { LoaderCircleIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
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
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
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
      }
      title={`Delete this comment by ${name}?`}
      description="It's removed from the project for everyone. This can't be undone."
      onConfirm={remove}
    />
  );
}
