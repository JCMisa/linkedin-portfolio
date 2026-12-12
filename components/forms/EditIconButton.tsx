"use client";

import { forwardRef, type ComponentProps } from "react";
import { PencilIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Circular pencil edit button used on profile sections and intro header. */
export const EditIconButton = forwardRef<
  HTMLButtonElement,
  ComponentProps<"button"> & { label: string }
>(({ label, className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    aria-label={label}
    title={label}
    className={cn(
      "flex size-8 flex-none cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
      className,
    )}
    {...props}
  >
    <PencilIcon className="size-4" aria-hidden />
  </button>
));
EditIconButton.displayName = "EditIconButton";
