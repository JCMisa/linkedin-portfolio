"use client";

import type { ReactNode } from "react";
import { useTransition } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { EyeIcon, EyeOffIcon, ImageIcon, LoaderCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/EmptyState";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Button } from "@/components/ui/button";
import { setCommentHidden } from "@/features/projects/actions/comments";
import { getActionError } from "@/lib/action-result";
import { ADMIN_TIME_ZONE, memberHref } from "../constants";
import { useRefreshAdmin } from "../hooks";
import type { HiddenComment } from "../posts-queries";
import { CommentDeleteButton } from "./CommentDeleteButton";

const hiddenOn = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: ADMIN_TIME_ZONE,
});

/** Shows a hidden comment to everyone again. */
function UnhideButton({
  commentId,
  name,
}: {
  commentId: string;
  name: string;
}) {
  const refreshAdmin = useRefreshAdmin();
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();

  const unhide = () =>
    startTransition(async () => {
      const error = getActionError(
        await setCommentHidden({ commentId, hidden: false }),
      );
      if (error) {
        toast.error(error);
        return;
      }
      toast.success("Comment is visible again.");
      // This browser may still hold the project's comments
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      refreshAdmin();
    });

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={unhide}
      disabled={isPending}
      aria-label={`Unhide comment by ${name}`}
    >
      {isPending ? (
        <LoaderCircleIcon className="animate-spin" aria-hidden />
      ) : (
        <EyeIcon aria-hidden />
      )}
      Unhide
    </Button>
  );
}

/** Every comment and reply you've hidden, with Unhide and Delete. */
export function HiddenCommentsList({
  comments,
  total,
  end,
}: {
  comments: HiddenComment[];
  /** How many are hidden in all (not just the batches shown). */
  total: number;
  /** Below the list: loads the next batch (`<ListEnd>`). */
  end?: ReactNode;
}) {
  if (comments.length === 0) {
    return (
      <div className="rounded-lg bg-card">
        <EmptyState
          icon={EyeOffIcon}
          title="No hidden comments"
          description="Comments you hide from a project's thread will show up here, with a way to bring them back."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="px-1 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground tabular-nums">
          {total.toLocaleString("en-US")}
        </span>{" "}
        hidden {total === 1 ? "comment" : "comments"}, most recently hidden
        first. Everyone else sees only that it was hidden.
      </p>
      <div className="overflow-hidden rounded-lg bg-card">
        <ul className="divide-y">
          {comments.map((c) => (
            <li key={c.id}>
              <article className="flex flex-col gap-3 p-3 sm:flex-row sm:items-start sm:p-4">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <PersonAvatar name={c.name} src={c.image} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <Link
                        href={memberHref(c.userId)}
                        className="font-semibold wrap-break-word hover:text-primary hover:underline"
                      >
                        {c.name}
                      </Link>{" "}
                      <span className="text-muted-foreground">
                        {c.isReply ? "replied on " : "commented on "}
                      </span>
                      <Link
                        href={`/projects/${c.projectId}`}
                        className="font-semibold wrap-break-word hover:text-primary hover:underline"
                      >
                        {c.projectTitle}
                      </Link>
                    </p>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <EyeOffIcon className="size-3" aria-hidden />
                      Hidden{" "}
                      <time dateTime={c.hiddenAt.toISOString()}>
                        {hiddenOn.format(c.hiddenAt)}
                      </time>
                    </p>
                    {c.content && (
                      <p className="mt-1 line-clamp-4 text-sm wrap-break-word whitespace-pre-line">
                        {c.content}
                      </p>
                    )}
                    {(c.hasImage || c.hasGif) && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <ImageIcon className="size-3.5" aria-hidden />
                        {c.hasImage ? "Has an image" : "Has a GIF"}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 self-end sm:self-start">
                  <UnhideButton commentId={c.id} name={c.name} />
                  <CommentDeleteButton commentId={c.id} name={c.name} />
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
      {end}
    </div>
  );
}
