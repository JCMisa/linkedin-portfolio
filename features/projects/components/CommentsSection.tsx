"use client";

import { MoveDiagonalIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { CommentSkeleton } from "@/components/shared/skeletons";
import { useCurrentUser } from "@/features/users/hooks";
import { cn } from "@/lib/utils";
import {
  useCreateComment,
  useLinkedThread,
  useProjectComments,
  type CommentsPage,
} from "../hooks";
import { CommentComposer } from "./CommentComposer";
import { CommentThread } from "./CommentThread";

/**
 * A post's comments: the composer on top, then the threads, newest first,
 * with "See N more comments" for the next batch.
 */
export function CommentsSection({
  projectId,
  ownerHeadline,
  initialPage,
  autoFocus = false,
  linkedCommentId,
  className,
}: {
  projectId: string;
  /** Shown under the owner's name in their comments. */
  ownerHeadline: string;
  /** The first batch rendered on the server (the project page). */
  initialPage?: CommentsPage;
  /** Focus the composer (opened with the post's Comment button). */
  autoFocus?: boolean;
  /** From a "?comment=" link: its thread shows first, highlighted. */
  linkedCommentId?: string;
  className?: string;
}) {
  const { user: me, isAdmin, isLoading: userLoading } = useCurrentUser();
  const thread = useProjectComments(projectId, initialPage);
  const create = useCreateComment(projectId);
  const linked = useLinkedThread(projectId, linkedCommentId);
  const pinned = linkedCommentId ? linked.thread : undefined;
  // The linked thread isn't listed twice
  const comments = thread.comments.filter((c) => c.id !== pinned?.id);

  // Roughly how many comments and replies aren't on screen yet
  const shown = [...comments, ...(pinned ? [pinned] : [])].reduce(
    (n, c) => n + 1 + c.replyCount,
    0,
  );
  const remaining = Math.max(0, thread.total - shown);

  // A "#comment-<id>" link scrolls to that comment once it has loaded
  const scrolled = useRef(false);
  useEffect(() => {
    const hash = window.location.hash;
    if (scrolled.current || !hash.startsWith("#comment-")) return;
    const el = document.getElementById(hash.slice(1));
    if (!el) return;
    scrolled.current = true;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [thread.comments]);

  return (
    <div className={cn("flex w-full flex-col gap-4", className)}>
      {userLoading ? (
        <div className="flex items-center gap-2" aria-hidden>
          <span className="size-10 shrink-0 rounded-full bg-muted" />
          <span className="h-10 flex-1 rounded-3xl border border-input" />
        </div>
      ) : (
        <CommentComposer
          signInPath={`/projects/${projectId}`}
          me={me}
          label="Add a comment"
          autoFocus={autoFocus}
          onSubmit={async (draft) => {
            try {
              await create.mutateAsync(draft);
              return true;
            } catch {
              return false;
            }
          }}
        />
      )}

      {linkedCommentId &&
        (pinned ? (
          <CommentThread
            key={linkedCommentId}
            comment={pinned}
            projectId={projectId}
            me={me}
            isAdmin={isAdmin}
            ownerHeadline={ownerHeadline}
            linkedId={linkedCommentId}
          />
        ) : linked.gone ? (
          <p
            role="status"
            className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground"
          >
            That comment is no longer available.
          </p>
        ) : linked.failed ? (
          <p role="alert" className="text-sm text-muted-foreground">
            Couldn&apos;t load that comment.{" "}
            <button
              type="button"
              onClick={() => linked.retry()}
              className="cursor-pointer font-semibold text-primary hover:underline"
            >
              Try again
            </button>
          </p>
        ) : (
          <div aria-busy>
            <CommentSkeleton />
          </div>
        ))}

      {thread.isLoading ? (
        <div className="flex flex-col gap-4" aria-busy>
          <CommentSkeleton />
          <CommentSkeleton />
        </div>
      ) : (
        comments.length > 0 && (
          <ul aria-label="Comments" className="flex flex-col gap-4">
            {comments.map((comment) => (
              <li key={comment.id}>
                <CommentThread
                  comment={comment}
                  projectId={projectId}
                  me={me}
                  isAdmin={isAdmin}
                  ownerHeadline={ownerHeadline}
                />
              </li>
            ))}
          </ul>
        )
      )}

      {thread.isLoadingMore && (
        <div className="flex flex-col gap-4" aria-busy>
          <CommentSkeleton />
          <CommentSkeleton />
        </div>
      )}

      {thread.hasMore && !thread.isLoadingMore && (
        <div className="flex flex-col items-start gap-1">
          {thread.loadMoreFailed && (
            <p role="alert" className="text-xs text-muted-foreground">
              Couldn&apos;t load more comments.
            </p>
          )}
          <button
            type="button"
            onClick={() => thread.loadMore()}
            disabled={!thread.canLoadMore}
            className="flex cursor-pointer items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-default disabled:opacity-60"
          >
            <span className="flex size-8 items-center justify-center rounded-full border">
              <MoveDiagonalIcon className="size-4" />
            </span>
            {thread.loadMoreFailed
              ? "Try again"
              : remaining > 0
                ? `See ${remaining} more ${remaining === 1 ? "comment" : "comments"}`
                : "See more comments"}
          </button>
        </div>
      )}
    </div>
  );
}
