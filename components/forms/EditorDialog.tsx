"use client";

import type { ReactNode } from "react";
import { Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface EditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  /** Optional element that opens the dialog (omit for externally controlled dialogs). */
  trigger?: ReactNode;
  /** Form submit handler, usually `form.handleSubmit(onValid)`. */
  onSubmit: (e?: React.BaseSyntheticEvent) => void | Promise<void>;
  isSubmitting?: boolean;
  /** Disable submit, e.g. while an image is uploading. */
  submitDisabled?: boolean;
  submitLabel?: string;
  /**
   * Left side of the pinned footer, for actions that must always be
   * reachable: "Add top voice", "Delete my feedback"…
   */
  footerStart?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * Shared shell for every create/edit dialog, LinkedIn style: the header and
 * the footer (Cancel / Save and `footerStart` actions) stay pinned while only
 * the form body scrolls. Render it inside shadcn <Form>.
 */
export function EditorDialog({
  open,
  onOpenChange,
  title,
  description,
  trigger,
  onSubmit,
  isSubmitting = false,
  submitDisabled = false,
  submitLabel = "Save",
  footerStart,
  className,
  children,
}: EditorDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !isSubmitting && onOpenChange(next)}
    >
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        className={cn(
          "flex max-h-[min(90dvh,48rem)] flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-lg",
          className,
        )}
      >
        <form
          onSubmit={onSubmit}
          className="flex min-h-0 flex-1 flex-col"
          noValidate
        >
          <DialogHeader className="shrink-0 border-b px-6 pt-5 pr-12 pb-4 text-left">
            <DialogTitle className="text-xl">{title}</DialogTitle>
            {description && (
              <DialogDescription>{description}</DialogDescription>
            )}
          </DialogHeader>

          <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5 [&>*]:shrink-0">
            {children}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 border-t px-6 py-3">
            {footerStart && (
              <div className="flex flex-wrap items-center gap-2">
                {footerStart}
              </div>
            )}
            <div className="ml-auto flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || submitDisabled}>
                {isSubmitting && <Loader2Icon className="animate-spin" />}
                {isSubmitting ? "Saving…" : submitLabel}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
