"use client";

import Image from "next/image";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/*
 * Dialogs of a comment row, loaded with next/dynamic from CommentItem so
 * pages with comments don't ship them until they're needed.
 */

export /** A comment's picture: opens full size in a dialog. */
function CommentImage({ src }: { src: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="View image full size"
          className="mt-2 block w-fit cursor-zoom-in overflow-hidden rounded-lg border"
        >
          <Image
            src={src}
            alt=""
            width={400}
            height={300}
            sizes="(max-width: 640px) 80vw, 400px"
            className="h-auto max-h-80 w-auto max-w-full object-contain"
          />
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-[calc(100%-2rem)] border-0 bg-black/90 p-2 sm:max-w-3xl">
        <DialogTitle className="sr-only">Comment image</DialogTitle>
        <Image
          src={src}
          alt=""
          width={1600}
          height={1200}
          sizes="(max-width: 768px) 100vw, 768px"
          className="h-auto max-h-[85vh] w-full object-contain"
        />
      </DialogContent>
    </Dialog>
  );
}

/** "Delete this comment?" Mounted only while it's open. */
export function DeleteCommentDialog({
  hasReplies,
  onConfirm,
  onClose,
}: {
  hasReplies: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Delete this comment?"
      description={
        hasReplies
          ? "Its replies will be deleted too. This can't be undone."
          : "This can't be undone."
      }
      onConfirm={onConfirm}
    />
  );
}
