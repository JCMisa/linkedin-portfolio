"use client";

import type { MouseEvent, ReactNode } from "react";
import { LoaderCircleIcon } from "lucide-react";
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
import { buttonVariants } from "@/components/ui/button";

interface ConfirmDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
  title: ReactNode;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  pendingLabel?: string;
  pending?: boolean;
  destructive?: boolean;
  /** Keep the dialog open on click so an async `onConfirm` can close it after settling. */
  preventAutoClose?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * Confirmation dialog wrapping shadcn `AlertDialog` with destructive styling
 * and consistent pending state across trigger-based and controlled flows.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  pendingLabel,
  pending = false,
  destructive = true,
  preventAutoClose = false,
  onConfirm,
}: ConfirmDialogProps) {
  const handleConfirm = (event: MouseEvent<HTMLButtonElement>) => {
    if (preventAutoClose) event.preventDefault();
    void onConfirm();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={pending}
            className={
              destructive
                ? buttonVariants({ variant: "destructive" })
                : undefined
            }
          >
            {pending ? (
              pendingLabel ? (
                pendingLabel
              ) : (
                <LoaderCircleIcon className="size-4 animate-spin" />
              )
            ) : (
              confirmLabel
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
