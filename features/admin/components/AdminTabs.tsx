import Link from "next/link";
import { cn } from "@/lib/utils";

export interface AdminTabItem {
  key: string;
  label: string;
  href: string;
  current: boolean;
  count?: number;
}

/** Horizontal underline navigation tabs used across admin views. */
export function AdminTabs({
  ariaLabel,
  items,
  activeCountTone = "solid",
  dragScroll = false,
  listClassName,
}: {
  ariaLabel: string;
  items: AdminTabItem[];
  activeCountTone?: "solid" | "soft";
  dragScroll?: boolean;
  listClassName?: string;
}) {
  return (
    <nav aria-label={ariaLabel} className="border-b">
      <ul
        data-drag-scroll={dragScroll ? true : undefined}
        className={cn(
          "-mb-px flex gap-1",
          dragScroll && "no-scrollbar overflow-x-auto",
          listClassName,
        )}
      >
        {items.map((item) => (
          <li key={item.key} className="shrink-0">
            <Link
              href={item.href}
              aria-current={item.current ? "page" : undefined}
              scroll={false}
              className={cn(
                "flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors",
                item.current
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
              {item.count !== undefined && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-xs tabular-nums",
                    item.current
                      ? activeCountTone === "soft"
                        ? "bg-primary-soft text-primary"
                        : "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                  )}
                >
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
