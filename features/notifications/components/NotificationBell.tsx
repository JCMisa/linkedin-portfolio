"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { BellIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useCurrentUser } from "@/features/users/hooks";
import { cn } from "@/lib/utils";
import { BADGE_MAX } from "../constants";
import { useNotifications } from "../hooks";
import { NotificationList } from "./NotificationList";

/** Below this width the list is a bottom sheet (Tailwind's `sm`). */
const PHONE_QUERY = "(max-width: 639px)";

/**
 * The navbar bell with its unread count. Opens a popover (a bottom sheet on
 * phones) with the newest notifications and marks them seen. `nav` renders
 * it as a LinkedIn nav item (icon over a label), `icon` as a round button.
 */
export default function NotificationBell({
  variant,
}: {
  variant: "nav" | "icon";
}) {
  const { user } = useUser();
  const { isAdmin } = useCurrentUser();
  const query = useNotifications(user?.id);
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const unread = query.data?.unread ?? 0;
  const shown = unread > BADGE_MAX ? `${BADGE_MAX}+` : String(unread);
  const label = unread ? `Notifications, ${shown} unread` : "Notifications";

  const toggle = () => {
    if (!open) {
      setPhone(window.matchMedia(PHONE_QUERY).matches);
      void query.open();
    }
    setOpen(!open);
  };

  /** Neither menu has a Radix trigger, so focus is returned by hand. */
  const refocus = (e: Event) => {
    e.preventDefault();
    buttonRef.current?.focus({ preventScroll: true });
  };

  const icon = (
    <span className="relative flex size-6 items-center justify-center">
      <BellIcon className={variant === "nav" ? "size-6" : "size-5"} />
      {unread > 0 && (
        <span
          aria-hidden
          className="absolute -top-1.5 left-3 min-w-4.5 rounded-full bg-primary px-1 text-center text-[11px] leading-4.5 font-semibold text-primary-foreground tabular-nums"
        >
          {shown}
        </span>
      )}
    </span>
  );

  const buttonProps = {
    ref: buttonRef,
    onClick: toggle,
    "aria-label": label,
    "aria-haspopup": "dialog" as const,
    "aria-expanded": open,
  };

  const list = (
    <NotificationList
      items={query.data?.items}
      now={new Date(query.dataUpdatedAt)}
      isError={query.isError}
      isAdmin={isAdmin}
      onRetry={() => void query.refetch()}
      onMarkRead={(id) => void query.markRead(id)}
      onNavigate={() => setOpen(false)}
    />
  );

  const markAllButton = unread > 0 && (
    <button
      type="button"
      onClick={() => void query.markAllRead()}
      className="cursor-pointer rounded-sm px-1.5 py-0.5 text-xs font-semibold text-primary transition-colors hover:bg-accent"
    >
      Mark all read
    </button>
  );

  const seeAll = isAdmin && (
    <Link
      href="/admin/activity"
      onClick={() => setOpen(false)}
      className="block border-t px-4 py-3 text-center text-sm font-semibold text-primary hover:bg-accent"
    >
      See all activity
    </Link>
  );

  return (
    <>
      <Popover open={open && !phone} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          {variant === "nav" ? (
            <button
              type="button"
              {...buttonProps}
              className={cn(
                "flex h-13 w-14 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 transition-colors xl:w-18 2xl:w-20",
                open
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {icon}
              <span
                aria-hidden
                className="hidden text-xs leading-none xl:inline"
              >
                Notifications
              </span>
            </button>
          ) : (
            <Button type="button" {...buttonProps} variant="ghost" size="icon">
              {icon}
            </Button>
          )}
        </PopoverAnchor>
        <PopoverContent
          align="end"
          collisionPadding={8}
          aria-label="Notifications"
          className="w-96 overflow-hidden bg-card p-0"
          onCloseAutoFocus={refocus}
          // The button toggles the popover itself
          onInteractOutside={(e) => {
            if (buttonRef.current?.contains(e.target as Node)) {
              e.preventDefault();
            }
          }}
        >
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="text-base font-semibold">Notifications</h2>
            {markAllButton}
          </div>
          <div className="max-h-[min(28rem,70dvh)] overflow-y-auto overscroll-contain">
            {list}
          </div>
          {seeAll}
        </PopoverContent>
      </Popover>

      <Sheet open={open && phone} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          onCloseAutoFocus={refocus}
          className="max-h-[85dvh] gap-0 overflow-hidden rounded-t-lg bg-card"
        >
          <SheetHeader className="border-b pr-12">
            <div className="flex items-center justify-between gap-2">
              <SheetTitle>Notifications</SheetTitle>
              {markAllButton}
            </div>
            <SheetDescription className="sr-only">
              Your newest notifications.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 overflow-y-auto overscroll-contain">
            {list}
          </div>
          {seeAll}
        </SheetContent>
      </Sheet>
    </>
  );
}
