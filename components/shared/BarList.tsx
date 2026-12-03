import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A count as shown next to bars and in stat tiles: "1,204". */
export const fmt = (n: number) => n.toLocaleString("en-US");

/** Single-hue horizontal bars with the value as text (never color alone). */
export function BarList({
  items,
  barClassName = "bg-primary",
}: {
  items: { key: string; label: ReactNode; value: number; hint?: string }[];
  barClassName?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.key} className="space-y-1.5">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{item.label}</span>
            <span className="shrink-0 font-semibold tabular-nums">
              {fmt(item.value)}
            </span>
          </div>
          {item.hint && (
            <p className="-mt-1 truncate text-xs text-muted-foreground">
              {item.hint}
            </p>
          )}
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full", barClassName)}
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
