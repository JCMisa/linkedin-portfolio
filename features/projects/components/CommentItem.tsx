"use client";

import { EyeOffIcon, MoreHorizontalIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useId, useState, type ReactNode, useEffect, useRef } from "react";
import { toast } from "sonner";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { useCommentTranslation } from "@/features/translation/components/useCommentTranslation";
import { useNow } from "@/hooks/use-now";
import type { Viewer } from "@/lib/auth";
import { formatMonthYear, timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";
import {
  PENDING_COMMENT,
  useCommentReaction,
  useDeleteComment,
  useEditComment,
  useSetCommentHidden,
} from "../hooks";
import type { ProjectComment } from "../types";
import { ClampedText } from "./ClampedText";
import { CommentComposer } from "./CommentComposer";
import { ReactionButton } from "./ReactionButton";
import { ReactionChip } from "./ReactionIcon";

// Rarely opened, so they load on demand and stay out of the page's bundle
const CommentImage = dynamic(() =>
  import("./comment-dialogs").then((m) => m.CommentImage),
);
const DeleteCommentDialog = dynamic(() =>
  import("./comment-dialogs").then((m) => m.DeleteCommentDialog),
);
const loadMenu = () => import("./CommentMenu");
const preloadMenu = () => void loadMenu();
const CommentMenu = dynamic(() => loadMenu().then((m) => m.CommentMenu));

const menuTrigger =
  "cursor-pointer rounded-full p-1 transition-colors hover:bg-accent hover:text-foreground";

const footerButton =
  "flex cursor-pointer items-center gap-1 rounded-sm px-1 py-0.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50";

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const WORD_CHAR = /[\p{L}\p{N}_]/u;

/** "@" + one to four capitalized words, for names not seen in the thread. */
const CAPITALIZED_NAME = String.raw`\p{Lu}[\p{L}\p{N}'.-]*(?: \p{Lu}[\p{L}\p{N}'.-]*){0,3}`;

/**
 * Comment text with "@Name" mentions highlighted: known participant names
 * (any case, e.g. "@jcm"), or capitalized names after "@".
 */
function withMentions(text: string, names: string[]): ReactNode {
  if (!text.includes("@")) return text;
  const known = [...new Set(names)]
    .map((n) => n.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);

  const knownPattern = known.length
    ? new RegExp(`@(?:${known.join("|")})(?=$|[^\\p{L}\\p{N}_])`, "giu")
    : null;
  const fallbackPattern = new RegExp(
    `@${CAPITALIZED_NAME}(?=$|[^\\p{L}\\p{N}_])`,
    "gu",
  );

  // Find non-overlapping matches (known names take precedence over fallback)
  const ranges: Array<{ start: number; end: number }> = [];
  const collect = (pattern: RegExp) => {
    let hit: RegExpExecArray | null;
    while ((hit = pattern.exec(text)) !== null) {
      const start = hit.index;
      if (start > 0 && WORD_CHAR.test(text[start - 1])) continue;
      const end = start + hit[0].length;
      if (ranges.some((r) => start < r.end && end > r.start)) continue;
      ranges.push({ start, end });
    }
  };
  if (knownPattern) collect(knownPattern);
  collect(fallbackPattern);
  if (ranges.length === 0) return text;

  ranges.sort((a, b) => a.start - b.start);
  const parts: ReactNode[] = [];
  let cursor = 0;
  ranges.forEach(({ start, end }, i) => {
    if (start > cursor) parts.push(text.slice(cursor, start));
    parts.push(
      <span key={i} className="font-semibold text-primary">
        {text.slice(start, end)}
      </span>,
    );
    cursor = end;
  });
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}

/**
 * One comment or reply: author, age, ⋯ menu, text (with "…more"), any
 * attachment, and the Like · Reply footer. Hidden comments show a
 * placeholder unless the viewer may read them.
 */
export function CommentItem({
  comment,
  projectId,
  me,
  isAdmin,
  ownerHeadline,
  mentionNames,
  replyCount,
  onReply,
  highlighted = false,
}: {
  comment: ProjectComment;
  projectId: string;
  me: Viewer | null;
  isAdmin: boolean;
  /** Shown under the owner's name ("Full-stack developer"). */
  ownerHeadline: string;
  /** Names to highlight as "@Name" mentions. */
  mentionNames: string[];
  /** Top-level comments only: replies under it. */
  replyCount?: number;
  onReply?: (comment: ProjectComment) => void;
  /** The target of a link: tinted, and scrolled to when it appears. */
  highlighted?: boolean;
}) {
  const nameId = useId();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (highlighted) {
      ref.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [highlighted]);
  const now = useNow();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  /** The ⋯ menu was asked for: its code loads and it opens. */
  const [menuWanted, setMenuWanted] = useState(false);
  const { summary, react } = useCommentReaction(projectId, comment);
  const translation = useCommentTranslation(comment.content);
  const edit = useEditComment(projectId);
  const hide = useSetCommentHidden(projectId);
  const remove = useDeleteComment(projectId);

  const { author } = comment;
  const isReply = comment.parentId !== null;
  const pending = comment.id.startsWith(PENDING_COMMENT);
  const mine = !!me && author.id === me.id;
  const readable = comment.content !== null;
  const busy = pending || remove.isPending;

  const copyLink = async () => {
    const url = `${window.location.origin}/projects/${projectId}?comment=${comment.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied.");
    } catch {
      toast.error("Couldn't copy the link.");
    }
  };

  const menuLabel = `More actions for ${author.name}'s comment`;
  const headline = author.isOwner
    ? ownerHeadline
    : author.headline || `Member since ${formatMonthYear(author.memberSince)}`;

  return (
    <article
      ref={ref}
      id={`comment-${comment.id}`}
      aria-labelledby={nameId}
      aria-busy={busy || undefined}
      className={cn(
        "flex min-w-0 flex-1 scroll-mt-20 gap-2 transition-opacity",
        busy && "opacity-60",
        highlighted && "-m-1.5 rounded-lg bg-primary-soft p-1.5",
      )}
    >
      {highlighted && <span className="sr-only">Linked comment</span>}
      <PersonAvatar
        name={author.name}
        src={author.image}
        className={cn("relative z-10", isReply ? "size-8" : "size-10")}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Name, headline, age and menu */}
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="flex min-w-0 items-center gap-1.5">
              {isAdmin && !pending ? (
                <Link
                  id={nameId}
                  href={`/admin/users/${author.id}`}
                  translate="no"
                  className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                >
                  {author.name}
                </Link>
              ) : (
                <span
                  id={nameId}
                  translate="no"
                  className="truncate text-sm font-semibold text-foreground"
                >
                  {author.name}
                </span>
              )}
              {author.isOwner && (
                <span className="shrink-0 rounded-sm bg-muted px-1 text-[11px] leading-4 font-semibold text-muted-foreground">
                  Author
                </span>
              )}
            </p>
            <p className="truncate text-xs text-muted-foreground">{headline}</p>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 text-xs text-muted-foreground">
            {pending ? (
              <span>Posting…</span>
            ) : (
              now && (
                <time dateTime={new Date(comment.createdAt).toISOString()}>
                  {timeAgo(comment.createdAt, now)}
                  {comment.editedAt && " · Edited"}
                </time>
              )
            )}
            {!pending &&
              (menuWanted ? (
                <CommentMenu
                  label={menuLabel}
                  triggerClassName={menuTrigger}
                  canEdit={mine && readable}
                  canHide={isAdmin}
                  canDelete={mine || isAdmin}
                  hidden={comment.hidden}
                  onCopyLink={copyLink}
                  onEdit={() => setEditing(true)}
                  onToggleHidden={() =>
                    hide.mutate({
                      commentId: comment.id,
                      hidden: !comment.hidden,
                    })
                  }
                  onDelete={() => setConfirmDelete(true)}
                />
              ) : (
                // A plain button until first used; the menu code loads then
                <button
                  type="button"
                  aria-label={menuLabel}
                  aria-haspopup="menu"
                  onPointerEnter={preloadMenu}
                  onFocus={preloadMenu}
                  onClick={() => setMenuWanted(true)}
                  className={menuTrigger}
                >
                  <MoreHorizontalIcon className="size-4" />
                </button>
              ))}
          </div>
        </div>

        {/* Body */}
        <div className="mt-1.5">
          {editing ? (
            <CommentComposer
              me={me}
              projectId={projectId}
              ownerHeadline={ownerHeadline}
              label="Edit your comment"
              submitLabel="Save"
              initialValue={comment.content ?? ""}
              existingAttachment={
                comment.imageUrl
                  ? { kind: "image", url: comment.imageUrl }
                  : comment.gifUrl
                    ? { kind: "gif", url: comment.gifUrl }
                    : undefined
              }
              size="sm"
              showAvatar={false}
              autoFocus
              onCancel={() => setEditing(false)}
              onSubmit={async ({
                content,
                removeAttachment,
                mentionUserIds,
              }) => {
                try {
                  await edit.mutateAsync({
                    commentId: comment.id,
                    content,
                    removeAttachment,
                    mentionUserIds,
                  });
                  setEditing(false);
                  return true;
                } catch {
                  return false;
                }
              }}
            />
          ) : readable ? (
            <div className={cn(comment.hidden && "opacity-50")}>
              {comment.hidden && (
                <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                  <EyeOffIcon className="size-3.5" />
                  Hidden from others
                </p>
              )}
              {translation.text && (
                // Other people's words stay as written unless asked
                <ClampedText translate="no" lang={translation.lang}>
                  {withMentions(translation.text, [
                    ...mentionNames,
                    ...comment.mentions,
                  ])}
                </ClampedText>
              )}
              {translation.label && (
                <button
                  type="button"
                  onClick={() => void translation.toggle()}
                  disabled={translation.disabled}
                  className={cn(
                    footerButton,
                    "mt-0.5 -ml-1 disabled:opacity-100",
                  )}
                >
                  {translation.label}
                </button>
              )}
              {comment.imageUrl && <CommentImage src={comment.imageUrl} />}
              {comment.gifUrl && (
                // Animated GIFs skip the image optimizer (GIPHY serves them)
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={comment.gifUrl}
                  alt="GIF"
                  loading="lazy"
                  className="mt-2 max-h-60 w-auto max-w-full rounded-lg"
                />
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground italic">
              This comment was hidden.
            </p>
          )}
        </div>

        {/* Footer: Like · Reply, top reactions on the right */}
        {readable && !editing && (
          <div className="mt-1 flex items-center gap-1">
            <ReactionButton
              reaction={summary.myReaction}
              onReact={react}
              className={footerButton}
              iconClassName="size-4"
              disabled={pending}
            />
            {onReply && (
              <>
                <span aria-hidden className="text-muted-foreground">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onReply(comment)}
                  disabled={pending}
                  className={footerButton}
                >
                  Reply
                </button>
              </>
            )}
            {!!replyCount && (
              <span className="text-xs text-muted-foreground">
                · {replyCount} {replyCount === 1 ? "reply" : "replies"}
              </span>
            )}
            {summary.total > 0 && (
              <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                <span aria-hidden className="flex -space-x-1">
                  {summary.top.map((r, i) => (
                    <ReactionChip
                      key={r.type}
                      type={r.type}
                      className={cn("relative", ["z-20", "z-10", "z-0"][i])}
                    />
                  ))}
                </span>
                {summary.total}
                <span className="sr-only">
                  {summary.total === 1 ? "reaction" : "reactions"}
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      {confirmDelete && (
        <DeleteCommentDialog
          hasReplies={!!replyCount}
          onConfirm={() => remove.mutate(comment.id)}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </article>
  );
}
