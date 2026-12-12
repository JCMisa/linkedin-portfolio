"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { Viewer } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { useCommentReplies, useCreateComment } from "../hooks";
import type { ProjectComment, ThreadComment } from "../types";
import { CommentComposer } from "./CommentComposer";
import { CommentItem } from "./CommentItem";
import { signInHref } from "@/lib/sign-in-href";

/*
 * Connector geometry. The parent avatar is 40px wide, so its centre is 20px
 * in; replies start 48px in (avatar + gap). Each row draws a curve from that
 * centre line into its anchor (a 32px avatar's middle, or a line of text),
 * and every row but the last carries the line on down to the next.
 */
const ANCHOR = { avatar: "h-7", text: "h-6" } as const;

function ThreadRow({
  last,
  anchor,
  children,
}: {
  last: boolean;
  anchor: keyof typeof ANCHOR;
  children: ReactNode;
}) {
  return (
    <li className="relative pt-3">
      <span
        aria-hidden
        className={cn(
          "absolute top-0 -left-7 w-6 rounded-bl-xl border-b border-l",
          ANCHOR[anchor],
        )}
      />
      {!last && (
        <span
          aria-hidden
          className="absolute top-0 bottom-0 -left-7 border-l"
        />
      )}
      {children}
    </li>
  );
}

const threadButton =
  "flex cursor-pointer items-center gap-1.5 rounded-sm px-1 text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-foreground disabled:cursor-default disabled:opacity-60";

/**
 * A top-level comment and its replies. Collapsed, it shows the newest reply
 * and "See previous replies"; expanded, every reply oldest first, loading
 * more in batches, with "Collapse replies" at the end of the line.
 */
export function CommentThread({
  comment,
  projectId,
  me,
  isAdmin,
  ownerHeadline,
  participantNames = [],
  linkedId,
}: {
  comment: ThreadComment;
  projectId: string;
  me: Viewer | null;
  isAdmin: boolean;
  ownerHeadline: string;
  participantNames?: string[];
  /** The comment or reply a link points at: highlighted and on screen. */
  linkedId?: string;
}) {
  const linkedReply = linkedId !== comment.id ? linkedId : undefined;
  const [expanded, setExpanded] = useState(!!linkedReply);
  /** The open reply box: who it answers, its mention, a key to refocus it. */
  const [replyTo, setReplyTo] = useState<{
    targetId: string;
    targetUserId?: number;
    prefill: string;
    key: number;
  }>();
  const replies = useCommentReplies(
    projectId,
    comment.id,
    expanded,
    linkedReply,
  );
  const create = useCreateComment(projectId);
  const router = useRouter();

  const loaded = replies.data?.pages.flatMap((page) => page.items);
  const shown: ProjectComment[] = expanded
    ? (loaded ??
      // A linked reply appears with the ones above it, so it stays put
      (comment.lastReply && !linkedReply ? [comment.lastReply] : []))
    : comment.lastReply
      ? [comment.lastReply]
      : [];
  const hasEarlier = !expanded && comment.replyCount > shown.length;
  const canCollapse = expanded && comment.replyCount > 1;

  const mentionNames = [
    comment.author.name,
    ...shown.map((r) => r.author.name),
    ...participantNames,
    ...(me ? [me.name] : []),
  ];

  const startReply = (target: ProjectComment) => {
    if (!me) {
      router.push(signInHref(`/projects/${projectId}?comment=${target.id}`));
      return;
    }
    const self = target.author.id === me.id;
    const mention = self ? "" : `@${target.author.name} `;
    setReplyTo({
      targetId: target.id,
      targetUserId: self ? undefined : target.author.id,
      prefill: mention,
      key: Date.now(),
    });
  };

  const item = (c: ProjectComment, top = false) => (
    <CommentItem
      comment={c}
      projectId={projectId}
      me={me}
      isAdmin={isAdmin}
      ownerHeadline={ownerHeadline}
      mentionNames={mentionNames}
      replyCount={top ? comment.replyCount : undefined}
      onReply={startReply}
      highlighted={c.id === linkedId}
    />
  );

  // Everything drawn under the comment, top to bottom
  const rows: { key: string; anchor: keyof typeof ANCHOR; node: ReactNode }[] =
    [];
  if (hasEarlier) {
    rows.push({
      key: "earlier",
      anchor: "text",
      node: (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className={threadButton}
        >
          See previous replies
        </button>
      ),
    });
  }
  for (const reply of shown) {
    rows.push({ key: reply.id, anchor: "avatar", node: item(reply) });
  }
  if (expanded && (replies.hasNextPage || replies.isFetchNextPageError)) {
    rows.push({
      key: "more",
      anchor: "text",
      node: (
        <button
          type="button"
          onClick={() => replies.fetchNextPage()}
          disabled={replies.isFetchingNextPage}
          className={threadButton}
        >
          {replies.isFetchingNextPage && (
            <LoaderCircleIcon className="size-3.5 animate-spin" />
          )}
          {replies.isFetchNextPageError
            ? "Couldn't load replies. Try again"
            : "See more replies"}
        </button>
      ),
    });
  }
  if (expanded && replies.isPending) {
    rows.push({
      key: "loading",
      anchor: "text",
      node: (
        <p className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
          <LoaderCircleIcon className="size-3.5 animate-spin" />
          Loading replies…
        </p>
      ),
    });
  }
  if (canCollapse) {
    rows.push({
      key: "collapse",
      anchor: "text",
      node: (
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className={threadButton}
        >
          Collapse replies
        </button>
      ),
    });
  }
  if (replyTo && me) {
    rows.push({
      key: `reply-${replyTo.key}`,
      anchor: "avatar",
      node: (
        <CommentComposer
          me={me}
          projectId={projectId}
          ownerHeadline={ownerHeadline}
          label={`Reply to ${comment.author.name}`}
          placeholder="Add a reply…"
          submitLabel="Reply"
          initialValue={replyTo.prefill}
          initialMentions={
            replyTo.targetUserId ? [replyTo.targetUserId] : undefined
          }
          size="sm"
          autoFocus
          onCancel={() => setReplyTo(undefined)}
          onSubmit={async (draft) => {
            try {
              await create.mutateAsync({
                ...draft,
                parentId: replyTo.targetId,
                threadId: comment.id,
              });
              setReplyTo(undefined);
              return true;
            } catch {
              return false;
            }
          }}
        />
      ),
    });
  }

  return (
    <div>
      <div className="relative">
        {rows.length > 0 && (
          // From under the comment's avatar down to the replies
          <span
            aria-hidden
            className="absolute top-11 bottom-0 left-5 border-l"
          />
        )}
        {item(comment, true)}
      </div>
      {rows.length > 0 && (
        <ul aria-label={`Replies to ${comment.author.name}`} className="pl-12">
          {rows.map((row, i) => (
            <ThreadRow
              key={row.key}
              anchor={row.anchor}
              last={i === rows.length - 1}
            >
              {row.node}
            </ThreadRow>
          ))}
        </ul>
      )}
    </div>
  );
}
