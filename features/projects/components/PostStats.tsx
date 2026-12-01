"use client";

import type { ComponentProps } from "react";
import type { ReactionSummary } from "../lib/reactions";
import { ReactionsStat } from "./Reactions";

/** LinkedIn-style action bar button: icon over label on mobile, side by side from sm. */
export const postActionClass =
  "flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md px-2 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50 sm:flex-row sm:gap-1.5 sm:text-sm";

/**
 * A post's stats row: reactions on the left, comments and shares on the
 * right. Renders nothing while all three are zero.
 */
export function PostStats({
  projectId,
  summary,
  commentsCount,
  sharesCount,
  commentsButton,
}: {
  projectId: string;
  summary: ReactionSummary;
  commentsCount: number;
  sharesCount: number;
  /** What "N comments" does (opens or jumps to the thread). */
  commentsButton: ComponentProps<"button">;
}) {
  if (summary.total === 0 && commentsCount === 0 && sharesCount === 0) {
    return null;
  }

  return (
    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
      <ReactionsStat projectId={projectId} summary={summary} />

      <div className="ml-auto flex shrink-0 items-center gap-1">
        {commentsCount > 0 && (
          <button
            type="button"
            {...commentsButton}
            className="cursor-pointer rounded-sm hover:text-primary hover:underline"
          >
            {commentsCount} {commentsCount === 1 ? "comment" : "comments"}
          </button>
        )}
        {commentsCount > 0 && sharesCount > 0 && <span aria-hidden>·</span>}
        {sharesCount > 0 && (
          <span>
            {sharesCount} {sharesCount === 1 ? "share" : "shares"}
          </span>
        )}
      </div>
    </div>
  );
}
