import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StatusTone = "success" | "primary" | "secondary" | "destructive";

const TONE_CLASSES: Record<StatusTone, string> = {
  success: "bg-success/15 text-success",
  primary: "bg-primary-soft text-primary",
  secondary: "bg-secondary text-secondary-foreground",
  destructive: "bg-destructive/15 text-destructive",
};

/** Compact rounded pill badge using semantic status tones. */
export function StatusPill({
  tone,
  children,
  className,
}: {
  tone: StatusTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
