import Link from "next/link";
import { cn } from "@/lib/utils";

export interface FilterPillItem {
  key: string;
  label: string;
  href: string;
  current: boolean;
  count?: number;
}

/**
 * Horizontal pill filter strip shared across admin tables and feeds.
 * Scrollable on narrow viewports with `data-drag-scroll` support.
 */
export function FilterPills({
  ariaLabel,
  items,
  variant = "card",
  ariaCurrentValue = "page",
  navClassName,
  listClassName,
}: {
  ariaLabel: string;
  items: FilterPillItem[];
  variant?: "card" | "ghost";
  ariaCurrentValue?: "page" | "true";
  navClassName?: string;
  listClassName?: string;
}) {
  return (
    <nav aria-label={ariaLabel} className={navClassName}>
      <ul
        data-drag-scroll
        className={cn("no-scrollbar flex gap-2 overflow-x-auto", listClassName)}
      >
        {items.map((item) => (
          <li key={item.key} className="shrink-0">
            <Link
              href={item.href}
              aria-current={item.current ? ariaCurrentValue : undefined}
              scroll={false}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold whitespace-nowrap transition-colors",
                item.current
                  ? "border-primary bg-primary-soft text-primary"
                  : cn(
                      variant === "card" && "bg-card",
                      "text-muted-foreground hover:bg-accent hover:text-foreground",
                    ),
              )}
            >
              {item.label}
              {item.count !== undefined && (
                <span className="tabular-nums">
                  {item.count.toLocaleString("en-US")}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
