"use client";

import { ImageIcon, SmileIcon } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { cn } from "@/lib/utils";
import type { Viewer } from "@/lib/auth";
import { COMMENT_MAX_LENGTH } from "../constants";

/** About 8 lines of text; taller drafts scroll inside the box. */
const MAX_TEXT_HEIGHT = 192;

/**
 * The comment box: one rounded container that is a single line while empty
 * and grows with the text, with the attachment buttons and (once there is
 * text) the send button inside it. Enter sends, Shift+Enter adds a line; on
 * touch keyboards Enter adds a line and the button sends.
 *
 * Used for new comments, replies (`size="sm"`, prefilled with a mention)
 * and edits (`onCancel`, no avatar).
 */
export function CommentComposer({
  me,
  label,
  placeholder = "Add a comment…",
  submitLabel = "Comment",
  initialValue = "",
  size = "md",
  autoFocus = false,
  showAvatar = true,
  onSubmit,
  onCancel,
}: {
  /** The signed-in user; null shows a sign-in prompt instead. */
  me: Viewer | null;
  /** Accessible name of the text box. */
  label: string;
  placeholder?: string;
  submitLabel?: string;
  initialValue?: string;
  size?: "md" | "sm";
  autoFocus?: boolean;
  showAvatar?: boolean;
  /** Resolves false when it failed, to put the text back. */
  onSubmit: (content: string) => Promise<boolean>;
  /** Shows a Cancel button (editing) and makes Escape cancel. */
  onCancel?: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  const [sending, setSending] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const hasText = value.trim().length > 0;
  const expanded = hasText || !!onCancel;
  const avatarClass = size === "sm" ? "size-8" : "size-10";

  // Grow with the text up to MAX_TEXT_HEIGHT
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXT_HEIGHT)}px`;
  }, [value]);

  // Focus with the cursor after any prefilled mention
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!autoFocus || !el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
    el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [autoFocus]);

  if (!me) {
    return (
      <div className="flex w-full items-center gap-2">
        {showAvatar && (
          <PersonAvatar name="?" className={cn(avatarClass, "opacity-60")} />
        )}
        <Link
          href="/sign-in"
          className="flex min-h-10 flex-1 items-center rounded-3xl border border-input px-4 text-sm text-muted-foreground transition-colors hover:bg-accent"
        >
          Sign in to comment
        </Link>
      </div>
    );
  }

  const submit = async () => {
    const content = value.trim();
    if (!content || sending) return;
    setSending(true);
    // Cleared at once (the comment shows optimistically); restored on failure
    setValue(onCancel ? content : "");
    const ok = await onSubmit(content);
    setSending(false);
    if (!ok) setValue(content);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape" && onCancel) {
      e.preventDefault();
      onCancel();
      return;
    }
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    // Phone keyboards have no Shift+Enter: there Enter adds a line
    if (window.matchMedia("(pointer: coarse)").matches) return;
    e.preventDefault();
    submit();
  };

  const tool =
    "flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5";

  return (
    <div className="flex w-full items-start gap-2">
      {showAvatar && (
        <PersonAvatar name={me.name} src={me.image} className={avatarClass} />
      )}
      <div
        className={cn(
          // The same border and corners empty or not; it only grows
          "flex min-w-0 flex-1 flex-wrap items-center rounded-3xl border border-input bg-card transition-colors focus-within:border-foreground/60",
          expanded ? "px-3 pt-2 pb-1.5" : "py-0.5 pr-1.5 pl-4",
        )}
      >
        <textarea
          ref={textRef}
          rows={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={COMMENT_MAX_LENGTH}
          placeholder={placeholder}
          aria-label={label}
          enterKeyHint="send"
          className={cn(
            "no-scrollbar min-w-0 resize-none bg-transparent py-1.5 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:outline-none",
            // Full width once it has text, so the tools wrap underneath
            expanded ? "basis-full" : "flex-1",
          )}
        />
        <div
          className={cn(
            "flex items-center gap-0.5",
            expanded && "w-full justify-between pt-1",
          )}
        >
          {/* Emoji, GIFs and images arrive with Phase 6 of the redesign */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled
              aria-label="Add an emoji"
              className={tool}
            >
              <SmileIcon />
            </button>
            <button
              type="button"
              disabled
              aria-label="Add a GIF"
              className={tool}
            >
              <span className="rounded-[3px] border-[1.5px] border-current px-0.5 text-[9px] leading-tight font-bold">
                GIF
              </span>
            </button>
            <button
              type="button"
              disabled
              aria-label="Add a photo"
              className={tool}
            >
              <ImageIcon />
            </button>
          </div>

          {expanded && (
            <div className="flex items-center gap-2">
              {value.length > COMMENT_MAX_LENGTH * 0.8 && (
                <span
                  className="text-xs text-muted-foreground"
                  aria-live="polite"
                >
                  {value.length}/{COMMENT_MAX_LENGTH}
                </span>
              )}
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="cursor-pointer rounded-full px-3 py-1 text-sm font-semibold text-muted-foreground hover:bg-accent"
                >
                  Cancel
                </button>
              )}
              {hasText && (
                <button
                  type="button"
                  onClick={submit}
                  disabled={sending}
                  className="cursor-pointer rounded-full bg-primary px-4 py-1 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
                >
                  {submitLabel}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
