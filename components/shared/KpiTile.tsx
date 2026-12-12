import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface KpiTileProps {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  translateValue?: boolean;
  className?: string;
}

/** Summary metric card used across portfolio KPI rows and admin profile views. */
export function KpiTile({
  icon: Icon,
  label,
  value,
  hint,
  translateValue = true,
  className,
}: KpiTileProps) {
  const displayValue =
    typeof value === "number" ? value.toLocaleString("en-US") : value;
  const titleAttr = typeof displayValue === "string" ? displayValue : undefined;

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-lg bg-card p-4",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm text-muted-foreground">{label}</p>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <p
        translate={translateValue ? undefined : "no"}
        title={titleAttr}
        className="truncate text-2xl font-semibold tabular-nums"
      >
        {displayValue}
      </p>
      {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
