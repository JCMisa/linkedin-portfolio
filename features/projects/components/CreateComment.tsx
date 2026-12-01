"use client";

import { useUser } from "@clerk/nextjs";
import Image from "next/image";
import { useState } from "react";
import { useCurrentUser } from "@/features/users/hooks";
import { useNow } from "@/hooks/use-now";
import {
  useCreateComment,
  useDeleteComment,
  useProjectComments,
  type CommentsPage,
} from "../hooks";
import {
  LoaderCircleIcon,
  MessageSquareIcon,
  MessageSquareMoreIcon,
  UserIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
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
import { EmptyState } from "@/components/shared/EmptyState";

import { COMMENT_MAX_LENGTH as COMMENT_MAX } from "../constants";

const CreateComment = ({
  projectId,
  initialPage,
}: {
  projectId: string;
  /** First batch rendered on the server (the project page). */
  initialPage?: CommentsPage;
}) => {
  const { user, isLoaded } = useUser();
  const router = useRouter();

  const [content, setContent] = useState("");
  const { user: currentUser, isAdmin } = useCurrentUser();
  const now = useNow(); // null while prerendering: times appear after load
  const thread = useProjectComments(projectId, initialPage);
  const fetchingComments = thread.isLoading;
  const createMutation = useCreateComment(projectId);
  const deleteMutation = useDeleteComment(projectId);
  const isSubmitting = createMutation.isPending || deleteMutation.isPending;

  const comments = thread.comments;

  const handleSubmit = () => {
    if (!isLoaded || !user) {
      router.push("/sign-in");
      return;
    }
    if (!content.trim() || isSubmitting) return;
    createMutation.mutate(
      { content: content.trim() },
      { onSuccess: () => setContent("") },
    );
  };

  const handleDelete = (commentId: string) => {
    if (!user || isSubmitting) return;
    deleteMutation.mutate(commentId);
  };

  const formatDate = (date: Date) => {
    if (!now) return null;
    const diff = now.getTime() - new Date(date).getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor(diff / (1000 * 60));

    if (days > 0) return `${days}d`;
    if (hours > 0) return `${hours}h`;
    if (minutes > 0) return `${minutes}m`;
    return "now";
  };

  return (
    <div className="mt-2 w-full rounded-lg p-4">
      {/* Comment Input */}
      <div className="mb-4 flex items-start gap-2">
        {user?.imageUrl ? (
          <Image
            src={user.imageUrl}
            alt=""
            width={32}
            height={32}
            className="size-8 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <UserIcon className="size-4" />
          </span>
        )}
        <div className="flex-1">
          <textarea
            placeholder={
              isLoaded && !user
                ? "Please sign in to comment"
                : "Add a public comment…"
            }
            disabled={!isLoaded || !user || isSubmitting}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={COMMENT_MAX}
            aria-label="Comment"
            className="min-h-15 w-full resize-none rounded-lg border border-input bg-transparent p-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          />
          <div className="mt-2 flex items-center justify-end gap-3">
            {content.length > COMMENT_MAX * 0.8 && (
              <span className="text-xs text-muted-foreground">
                {content.length}/{COMMENT_MAX}
              </span>
            )}
            <button
              onClick={handleSubmit}
              disabled={!content.trim() || isSubmitting || !user}
              className="cursor-pointer rounded-full bg-primary px-4 py-1 text-xs text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </div>
      </div>

      {/* Comments List */}
      {fetchingComments ? (
        <div className="flex items-center justify-center">
          <LoaderCircleIcon className="size-5 animate-spin" />
        </div>
      ) : (
        <div className="space-y-4">
          {comments && comments.length > 0 ? (
            comments.map((comment) => {
              const isCommentOwner =
                user && (comment.author.id === currentUser?.id || isAdmin)
                  ? true
                  : false;

              return isCommentOwner ? (
                <AlertDialog key={comment.id}>
                  <AlertDialogTrigger asChild>
                    <div
                      className={cn(
                        "group flex cursor-pointer items-start gap-2 rounded-lg p-2 transition-all duration-200 ease-in-out hover:bg-destructive/5",
                      )}
                    >
                      <Image
                        src={comment.author.image || "/empty-img.webp"}
                        alt=""
                        width={1000}
                        height={1000}
                        className="h-8 w-8 rounded-full object-cover"
                      />
                      <div className="flex-1">
                        <div className="rounded-lg px-2">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold">
                              {comment.author.name}
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-muted-foreground">
                                {formatDate(comment.createdAt)}
                              </span>
                              {/* {user &&
                          (comment.author.id === currentUser?.id ||
                            isAdmin) && (
                            <button
                              onClick={() => handleDelete(comment.id)}
                              className="cursor-pointer"
                              title={
                                isAdmin
                                  ? "Delete as admin"
                                  : "Delete your comment"
                              }
                            >
                              <TrashIcon className="size-3 text-destructive hover:text-destructive" />
                            </button>
                          )} */}
                            </div>
                          </div>
                          <p className="mt-1 text-xs whitespace-pre-wrap">
                            {comment.content ?? (
                              <span className="text-muted-foreground italic">
                                This comment was hidden by the author.
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete this comment?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This action cannot be undone. This will permanently
                        delete your comment for this project.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() =>
                          isCommentOwner ? handleDelete(comment.id) : {}
                        }
                      >
                        Continue
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : (
                <div
                  key={comment.id}
                  className={cn("group flex items-start gap-2 rounded-lg p-2")}
                >
                  <Image
                    src={comment.author.image || "/empty-img.webp"}
                    alt=""
                    width={1000}
                    height={1000}
                    className="h-8 w-8 rounded-full object-cover"
                  />
                  <div className="flex-1">
                    <div className="rounded-lg px-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold">
                          {comment.author.name}
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-muted-foreground">
                            {formatDate(comment.createdAt)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 text-xs whitespace-pre-wrap">
                        {comment.content ?? (
                          <span className="text-muted-foreground italic">
                            This comment was hidden by the author.
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <EmptyState
              size="compact"
              icon={MessageSquareIcon}
              title="No comments yet"
              description="Start the conversation."
            />
          )}
          {thread.hasMore && (
            <div className="flex flex-col items-start gap-1 pl-2">
              {thread.loadMoreFailed && (
                <p role="alert" className="text-xs text-muted-foreground">
                  Couldn&apos;t load more comments.
                </p>
              )}
              <button
                type="button"
                onClick={() => thread.loadMore()}
                disabled={!thread.canLoadMore}
                className="flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-default disabled:opacity-60"
              >
                {thread.isLoadingMore ? (
                  <LoaderCircleIcon className="size-4 animate-spin" />
                ) : (
                  <MessageSquareMoreIcon className="size-4" />
                )}
                {thread.isLoadingMore
                  ? "Loading comments…"
                  : thread.loadMoreFailed
                    ? "Try again"
                    : "Load more comments"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CreateComment;
