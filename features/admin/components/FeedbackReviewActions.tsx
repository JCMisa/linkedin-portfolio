"use client";

import { useTransition } from "react";
import { useRefreshAdmin } from "../hooks";
import {
  CheckIcon,
  EyeOffIcon,
  LoaderCircleIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { FeedbackStatus } from "@/features/feedback/constants";
import { reviewFeedback } from "@/features/feedback/actions";
import { getActionError } from "@/lib/action-result";

type Move = {
  to: FeedbackStatus;
  label: string;
  icon: LucideIcon;
  variant: "default" | "secondary" | "outline";
  done: string;
};

const MOVES: Record<FeedbackStatus, Move[]> = {
  pending: [
    {
      to: "rejected",
      label: "Reject",
      icon: XIcon,
      variant: "secondary",
      done: "Feedback rejected.",
    },
    {
      to: "approved",
      label: "Approve",
      icon: CheckIcon,
      variant: "default",
      done: "Published on your profile.",
    },
  ],
  approved: [
    {
      to: "rejected",
      label: "Unpublish",
      icon: EyeOffIcon,
      variant: "secondary",
      done: "Removed from your profile.",
    },
  ],
  rejected: [
    {
      to: "approved",
      label: "Approve",
      icon: CheckIcon,
      variant: "outline",
      done: "Published on your profile.",
    },
  ],
};

/**
 * Approve / reject / unpublish one entry. Every move can be undone from the
 * toast, which puts the entry back where it was. The server re-checks that
 * the caller is the owner (adminActionClient).
 */
export function FeedbackReviewActions({
  id,
  name,
  status,
}: {
  id: string;
  name: string;
  status: FeedbackStatus;
}) {
  const refreshAdmin = useRefreshAdmin();
  const [isPending, startTransition] = useTransition();

  const move = (to: FeedbackStatus, done: string) =>
    startTransition(async () => {
      const error = getActionError(await reviewFeedback({ id, status: to }));
      if (error) {
        toast.error(error);
        return;
      }
      toast.success(done, {
        description: `${name}'s feedback`,
        action: {
          label: "Undo",
          onClick: async () => {
            const undoError = getActionError(
              await reviewFeedback({ id, status }),
            );
            if (undoError) toast.error(undoError);
            refreshAdmin();
          },
        },
      });
      refreshAdmin();
    });

  return (
    <div className="mt-auto flex flex-wrap justify-end gap-2">
      {MOVES[status].map(({ to, label, icon: Icon, variant, done }) => (
        <Button
          key={to}
          type="button"
          size="sm"
          variant={variant}
          disabled={isPending}
          onClick={() => move(to, done)}
          aria-label={`${label} feedback from ${name}`}
        >
          {isPending ? <LoaderCircleIcon className="animate-spin" /> : <Icon />}
          {label}
        </Button>
      ))}
    </div>
  );
}
