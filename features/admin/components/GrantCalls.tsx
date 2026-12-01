"use client";

import { useState, useTransition } from "react";
import { useRefreshAdmin } from "../hooks";
import { LoaderCircleIcon, PhoneCallIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { adjustCalls } from "@/features/users/actions";
import { GRANT_PRESETS, MAX_GRANT } from "@/features/users/constants";
import { getActionError } from "@/lib/action-result";

const plural = (n: number) => `${n} ${n === 1 ? "call" : "calls"}`;

/**
 * Gives a member more voice-assistant calls, with Undo in the toast. The
 * server re-checks that the caller is the owner (adminActionClient).
 */
export function GrantCalls({ userId, name }: { userId: number; name: string }) {
  const refreshAdmin = useRefreshAdmin();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");

  const customAmount = Number(custom);
  const customValid =
    Number.isInteger(customAmount) &&
    customAmount >= 1 &&
    customAmount <= MAX_GRANT;

  const adjust = async (delta: number) => {
    const result = await adjustCalls({ userId, delta });
    const error = getActionError(result);
    if (error) {
      toast.error(error);
      return null;
    }
    return result!.data!.remaining;
  };

  const grant = (amount: number) =>
    startTransition(async () => {
      const remaining = await adjust(amount);
      if (remaining === null) return;
      setOpen(false);
      setCustom("");
      toast.success(`Added ${plural(amount)} for ${name}.`, {
        description: `They now have ${plural(remaining)}.`,
        action: {
          label: "Undo",
          onClick: async () => {
            await adjust(-amount);
            refreshAdmin();
          },
        },
      });
      refreshAdmin();
    });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Grant calls to ${name}`}
        >
          <PhoneCallIcon />
          <span className="hidden sm:inline">Grant calls</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-3">
        <p className="text-sm font-semibold wrap-break-word">
          Add calls for {name}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {GRANT_PRESETS.map((amount) => (
            <Button
              key={amount}
              type="button"
              variant="secondary"
              size="sm"
              disabled={isPending}
              onClick={() => grant(amount)}
              aria-label={`Add ${plural(amount)}`}
            >
              +{amount}
            </Button>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (customValid) grant(customAmount);
          }}
        >
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_GRANT}
            step={1}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Custom"
            aria-label={`Custom number of calls, 1 to ${MAX_GRANT}`}
            className="h-8"
          />
          <Button type="submit" size="sm" disabled={isPending || !customValid}>
            {isPending && <LoaderCircleIcon className="animate-spin" />}
            Add
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
