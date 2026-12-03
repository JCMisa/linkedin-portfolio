"use client";

import { ImageIcon, LoaderCircleIcon, SmileIcon, XIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { toast } from "sonner";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Viewer } from "@/lib/auth";
import {
  checkCommentImage,
  uploadCommentImage,
  type UploadedCommentImage,
} from "@/lib/upload-image";
import { cn } from "@/lib/utils";
import { COMMENT_IMAGE_TYPES, COMMENT_MAX_LENGTH } from "../constants";
import type { NewComment } from "../hooks";
import type { PickedGif } from "./GifPanel";
import { signInHref } from "@/lib/sign-in-href";

/** About 8 lines of text; taller drafts scroll inside the box. */
const MAX_TEXT_HEIGHT = 192;

const PanelLoading = () => (
  <div className="flex h-90 w-[min(20rem,calc(100vw-2rem))] items-center justify-center">
    <LoaderCircleIcon className="size-5 animate-spin text-muted-foreground" />
  </div>
);
// The pickers (and the emoji library) load the first time one opens
const loadEmojiPanel = () => import("./EmojiPanel");
const loadGifPanel = () => import("./GifPanel");
const EmojiPanel = dynamic(loadEmojiPanel, { loading: PanelLoading });
const GifPanel = dynamic(loadGifPanel, { loading: PanelLoading });
/** Hovering or focusing a picker button starts its download early. */
const preload = { emoji: loadEmojiPanel, gif: loadGifPanel };

/**
 * A new attachment in the box: an image or a GIF. The image stays on the
 * visitor's device until they send, so a removed or abandoned one never
 * reaches Cloudinary.
 */
type Attachment =
  | {
      kind: "image";
      file: File;
      /** Local preview (object URL). */
      previewUrl: string;
      /** Upload progress from 0 to 1 while sending, otherwise null. */
      progress: number | null;
      /** Cancels the upload in progress. */
      abort?: AbortController;
    }
  | { kind: "gif"; gif: PickedGif };

/** What an edited comment already has attached. */
export type ExistingAttachment = { kind: "image" | "gif"; url: string };

/** What the composer submits. */
export type ComposerDraft = Omit<NewComment, "parentId" | "threadId"> & {
  /** Editing: the existing image or GIF was removed. */
  removeAttachment?: boolean;
};

/**
 * The comment box: one rounded container that is a single line while empty
 * and grows with the text, with 😊 · GIF · 🖼 and (once there's something
 * to send) the send button inside it. Enter sends, Shift+Enter adds a line;
 * on touch keyboards Enter adds a line and the button sends.
 *
 * Used for new comments, replies (`size="sm"`, prefilled with a mention)
 * and edits (`onCancel`, no avatar; an existing attachment can be removed
 * but not replaced).
 */
export function CommentComposer({
  me,
  signInPath,
  label,
  placeholder = "Add a comment…",
  submitLabel = "Comment",
  initialValue = "",
  existingAttachment,
  size = "md",
  autoFocus = false,
  showAvatar = true,
  onSubmit,
  onCancel,
}: {
  /** The signed-in user; null shows a sign-in prompt instead. */
  me: Viewer | null;
  /** Where signing in from that prompt returns to. */
  signInPath?: string;
  /** Accessible name of the text box. */
  label: string;
  placeholder?: string;
  submitLabel?: string;
  initialValue?: string;
  existingAttachment?: ExistingAttachment;
  size?: "md" | "sm";
  autoFocus?: boolean;
  showAvatar?: boolean;
  /** Resolves false when it failed, to put the draft back. */
  onSubmit: (draft: ComposerDraft) => Promise<boolean>;
  /** Shows a Cancel button (editing) and makes Escape cancel. */
  onCancel?: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  const [sending, setSending] = useState(false);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [keepExisting, setKeepExisting] = useState(!!existingAttachment);
  const [picker, setPicker] = useState<"emoji" | "gif" | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  /** Where the cursor was, for emoji picked while the box isn't focused. */
  const selection = useRef({
    start: initialValue.length,
    end: initialValue.length,
  });

  const editing = !!onCancel;
  const hasText = value.trim().length > 0;
  const uploading =
    attachment?.kind === "image" && attachment.progress !== null;
  const hasAttachment = !!attachment || (!!existingAttachment && keepExisting);
  const expanded = hasText || hasAttachment || editing;
  const canSend = (hasText || hasAttachment) && !sending;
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

  // Free the local preview when it's no longer shown
  const previewUrl =
    attachment?.kind === "image" ? attachment.previewUrl : null;
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );
  // Removing the image or leaving mid-upload cancels the upload
  const abort = attachment?.kind === "image" ? attachment.abort : null;
  useEffect(() => () => abort?.abort(), [abort]);

  if (!me) {
    return (
      <div className="flex w-full items-center gap-2">
        {showAvatar && (
          <PersonAvatar name="?" className={cn(avatarClass, "opacity-60")} />
        )}
        <Link
          href={signInPath ? signInHref(signInPath) : "/sign-in"}
          className="flex min-h-10 flex-1 items-center rounded-3xl border border-input px-4 text-sm text-muted-foreground transition-colors hover:bg-accent"
        >
          Sign in to comment
        </Link>
      </div>
    );
  }

  const rememberSelection = () => {
    const el = textRef.current;
    if (el)
      selection.current = { start: el.selectionStart, end: el.selectionEnd };
  };

  const insertEmoji = (emoji: string) => {
    const { start, end } = selection.current;
    const next = value.slice(0, start) + emoji + value.slice(end);
    if (next.length > COMMENT_MAX_LENGTH) return;
    setValue(next);
    const caret = start + emoji.length;
    selection.current = { start: caret, end: caret };
  };

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    const problem = checkCommentImage(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setAttachment({
      kind: "image",
      file,
      previewUrl: URL.createObjectURL(file),
      progress: null,
    });
  };

  /** Uploads the attached image; null when it failed or was cancelled. */
  const uploadImage = async (
    image: Extract<Attachment, { kind: "image" }>,
  ): Promise<UploadedCommentImage | null> => {
    const setProgress = (progress: number | null) =>
      setAttachment((a) =>
        a?.kind === "image" && a.previewUrl === image.previewUrl
          ? { ...a, progress }
          : a,
      );
    const controller = new AbortController();
    setAttachment((a) =>
      a?.kind === "image" && a.previewUrl === image.previewUrl
        ? { ...a, progress: 0, abort: controller }
        : a,
    );
    try {
      return await uploadCommentImage(
        image.file,
        setProgress,
        controller.signal,
      );
    } catch (error) {
      setProgress(null);
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.error(
          error instanceof Error ? error.message : "Upload failed. Try again.",
        );
      }
      return null;
    }
  };

  const submit = async () => {
    if (!canSend) return;
    setSending(true);
    const content = value.trim();
    const draft: ComposerDraft = { content };
    if (attachment?.kind === "image") {
      // Only now does the image leave the device
      const uploaded = await uploadImage(attachment);
      if (!uploaded) {
        setSending(false);
        return;
      }
      draft.image = uploaded;
    } else if (attachment?.kind === "gif") {
      draft.gif = { id: attachment.gif.id, url: attachment.gif.url };
    }
    if (editing && existingAttachment && !keepExisting) {
      draft.removeAttachment = true;
    }

    // Cleared at once (the comment shows optimistically); restored on failure.
    // A failed save deletes the uploaded image on the server, so a retry
    // uploads it again.
    const before = { value, attachment };
    if (!editing) {
      setValue("");
      setAttachment(null);
    }
    const ok = await onSubmit(draft);
    setSending(false);
    if (!ok && !editing) {
      setValue(before.value);
      setAttachment(
        before.attachment?.kind === "image"
          ? {
              ...before.attachment,
              // The old preview URL was released when the box cleared
              previewUrl: URL.createObjectURL(before.attachment.file),
              progress: null,
              abort: undefined,
            }
          : before.attachment,
      );
    }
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
    "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50 data-[state=open]:bg-accent data-[state=open]:text-foreground [&_svg]:size-5";

  const pickerPopover = (
    kind: "emoji" | "gif",
    trigger: React.ReactNode,
    triggerLabel: string,
  ) => (
    <Popover
      open={picker === kind}
      onOpenChange={(open) => setPicker(open ? kind : null)}
    >
      <PopoverTrigger
        aria-label={triggerLabel}
        className={tool}
        onPointerDown={rememberSelection}
        onPointerEnter={() => void preload[kind]()}
        onFocus={() => void preload[kind]()}
      >
        {trigger}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        collisionPadding={8}
        // No zoom/slide: a heavy first render made it look like slow motion
        className="w-auto overflow-hidden bg-popover p-0 data-[state=closed]:animate-none data-[state=open]:animate-none"
        // Back in the box, with the cursor where the emoji went
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          const el = textRef.current;
          if (!el) return;
          el.focus({ preventScroll: true });
          const { start, end } = selection.current;
          el.setSelectionRange(start, end);
        }}
      >
        {kind === "emoji" ? (
          <EmojiPanel onPick={insertEmoji} />
        ) : (
          <GifPanel
            onPick={(gif) => {
              setAttachment({ kind: "gif", gif });
              setPicker(null);
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  );

  const removeButton = (onRemove: () => void, what: string) => (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove ${what}`}
      className="absolute top-1.5 right-1.5 flex size-7 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
    >
      <XIcon className="size-4" />
    </button>
  );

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
          // The text is already in the draft while its image uploads
          readOnly={sending}
          onKeyDown={onKeyDown}
          onSelect={rememberSelection}
          onBlur={rememberSelection}
          maxLength={COMMENT_MAX_LENGTH}
          placeholder={placeholder}
          aria-label={label}
          enterKeyHint="send"
          className={cn(
            "no-scrollbar min-w-0 resize-none bg-transparent py-1.5 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:outline-none",
            // Full width once it has content, so the tools wrap underneath
            expanded ? "basis-full" : "flex-1",
          )}
        />

        {/* The attachment, removable */}
        {(attachment || (existingAttachment && keepExisting)) && (
          <div className="basis-full pt-1 pb-1">
            <div className="relative w-fit max-w-full overflow-hidden rounded-xl border">
              {attachment?.kind === "image" ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={attachment.previewUrl}
                    alt="Image to attach"
                    className={cn(
                      "max-h-48 w-auto max-w-full",
                      attachment.progress !== null && "opacity-60",
                    )}
                  />
                  {attachment.progress !== null && (
                    <div
                      role="progressbar"
                      aria-label="Uploading image"
                      aria-valuenow={Math.round(attachment.progress * 100)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="absolute inset-x-2 bottom-2 h-1.5 overflow-hidden rounded-full bg-black/40"
                    >
                      <span
                        className="block h-full rounded-full bg-primary transition-[width]"
                        style={{
                          width: `${Math.max(5, attachment.progress * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                  {removeButton(() => setAttachment(null), "image")}
                </>
              ) : attachment?.kind === "gif" ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={attachment.gif.url}
                    alt={attachment.gif.title}
                    className="max-h-48 w-auto max-w-full"
                  />
                  {removeButton(() => setAttachment(null), "GIF")}
                </>
              ) : existingAttachment ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={existingAttachment.url}
                    alt={
                      existingAttachment.kind === "gif"
                        ? "GIF"
                        : "Attached image"
                    }
                    className="max-h-48 w-auto max-w-full"
                  />
                  {removeButton(
                    () => setKeepExisting(false),
                    existingAttachment.kind === "gif" ? "GIF" : "image",
                  )}
                </>
              ) : null}
            </div>
          </div>
        )}

        <div
          className={cn(
            "flex items-center gap-0.5",
            expanded && "w-full justify-between pt-1",
          )}
        >
          <div className="flex items-center gap-0.5">
            {pickerPopover("emoji", <SmileIcon />, "Add an emoji")}
            {/* An edit can remove its attachment but not add one */}
            {!editing && (
              <>
                {pickerPopover(
                  "gif",
                  <span className="rounded-[3px] border-[1.5px] border-current px-0.5 text-[9px] leading-tight font-bold">
                    GIF
                  </span>,
                  "Add a GIF",
                )}
                <button
                  type="button"
                  aria-label="Add a photo"
                  onClick={() => fileRef.current?.click()}
                  className={tool}
                >
                  <ImageIcon />
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept={COMMENT_IMAGE_TYPES.join(",")}
                  className="hidden"
                  tabIndex={-1}
                  aria-hidden
                  onChange={(e) => {
                    pickImage(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </>
            )}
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
              {(hasText || hasAttachment) && (
                <button
                  type="button"
                  onClick={submit}
                  disabled={!canSend}
                  className="cursor-pointer rounded-full bg-primary px-4 py-1 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-default disabled:opacity-60"
                >
                  {uploading ? "Uploading…" : submitLabel}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
