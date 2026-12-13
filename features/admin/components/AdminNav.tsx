"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ActivityIcon,
  BotIcon,
  InboxIcon,
  LayoutDashboardIcon,
  MessageSquareQuoteIcon,
  NewspaperIcon,
  UserPenIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ADMIN_SECTIONS, type AdminSectionIcon } from "../constants";

const ICONS: Record<AdminSectionIcon, LucideIcon> = {
  overview: LayoutDashboardIcon,
  activity: ActivityIcon,
  posts: NewspaperIcon,
  profile: UserPenIcon,
  feedback: MessageSquareQuoteIcon,
  inbox: InboxIcon,
  chatbot: BotIcon,
  users: UsersIcon,
};

/**
 * Admin sections: a vertical list in the desktop sidebar, a scrollable pill
 * row on mobile (no bottom bar, which would sit under the chatbot button).
 */
export function AdminNav({
  variant,
  badges = {},
}: {
  variant: "sidebar" | "pills";
  /** Items waiting per section href (e.g. pending feedback). */
  badges?: Record<string, number>;
}) {
  const pathname = usePathname();
  const sidebar = variant === "sidebar";

  return (
    <ul
      data-drag-scroll={sidebar ? undefined : ""}
      className={cn(
        sidebar
          ? "flex flex-col gap-1"
          : "no-scrollbar relative -mx-4 flex gap-2 overflow-x-auto px-4",
      )}
    >
      {ADMIN_SECTIONS.map(({ href, label, icon }) => {
        const Icon = ICONS[icon];
        const active =
          pathname === href ||
          (href !== "/admin" && pathname.startsWith(`${href}/`));

        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "transition-colors",
                sidebar
                  ? "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold"
                  : "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold",
                active
                  ? sidebar
                    ? "bg-primary-soft text-primary"
                    : "border-primary bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span className={cn(sidebar && "flex-1")}>{label}</span>
              {!!badges[href] && (
                <span className="rounded-full bg-primary px-1.5 py-0.5 text-[11px] leading-none font-semibold text-primary-foreground tabular-nums">
                  {badges[href]}
                  <span className="sr-only"> waiting</span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
