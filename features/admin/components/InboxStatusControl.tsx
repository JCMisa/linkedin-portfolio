"use client";

import { useState, useTransition } from "react";
import { useRefreshAdmin } from "../hooks";
import {
  CheckCircle2Icon,
  CircleDotIcon,
  LoaderCircleIcon,
  LoaderIcon,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import type { ConcernStatus } from "@/features/concerns/constants";
import { updateConcernStatus } from "@/features/concerns/actions";
import { updateInquiryStatus } from "@/features/contact/actions";
import { getActionError } from "@/lib/action-result";
import { cn } from "@/lib/utils";
import type { InboxSource } from "../constants";

const OPTIONS: { value: ConcernStatus; label: string; icon: LucideIcon }[] = [
  { value: "new", label: "New", icon: CircleDotIcon },
  { value: "in_progress", label: "In progress", icon: LoaderIcon },
  { value: "resolved", label: "Resolved", icon: CheckCircle2Icon },
];

/**
 * Moves one inbox item between statuses, with Undo in the toast. The server
 * re-checks that the caller is the owner (adminActionClient).
 */
export function InboxStatusControl({
  source,
  id,
  status,
}: {
  source: InboxSource;
  id: string;
  status: ConcernStatus;
}) {
  const refreshAdmin = useRefreshAdmin();
  const [isPending, startTransition] = useTransition();
  const [target, setTarget] = useState<ConcernStatus | null>(null);

  const save = async (next: ConcernStatus) => {
    const action =
      source === "message" ? updateConcernStatus : updateInquiryStatus;
    const error = getActionError(await action({ id, status: next }));
    if (error) toast.error(error);
    return !error;
  };

  const change = (next: ConcernStatus) => {
    if (next === status) return;
    setTarget(next);
    startTransition(async () => {
      if (!(await save(next))) return;
      const label = OPTIONS.find((o) => o.value === next)!.label.toLowerCase();
      toast.success(`Marked as ${label}.`, {
        action: {
          label: "Undo",
          onClick: async () => {
            await save(status);
            refreshAdmin();
          },
        },
      });
      refreshAdmin();
    });
  };

  return (
    <div
      role="group"
      aria-label="Status"
      className="flex w-full rounded-full border p-1 sm:w-auto"
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={status === value}
          disabled={isPending}
          onClick={() => change(value)}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors disabled:cursor-wait sm:flex-none",
            status === value
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          {isPending && target === value ? (
            <LoaderCircleIcon className="size-4 animate-spin" aria-hidden />
          ) : (
            <Icon className="size-4" aria-hidden />
          )}
          {label}
        </button>
      ))}
    </div>
  );
}
