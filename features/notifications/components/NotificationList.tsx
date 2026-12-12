"use client";

import Link from "next/link";
import {
  AtSignIcon,
  BellIcon,
  EyeOffIcon,
  LoaderCircleIcon,
  ThumbsUpIcon,
  type LucideIcon,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Button } from "@/components/ui/button";
import { ACTIVITY_ICONS } from "@/features/admin/activity-icons";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { Notification, NotificationKind } from "../types";

const NOTIFICATION_ICONS: Record<NotificationKind, LucideIcon> = {
  ...ACTIVITY_ICONS,
  comment_reaction: ThumbsUpIcon,
  mention: AtSignIcon,
};

/** The bell's contents: loading, failed, empty, or the newest rows. */
export function NotificationList({
  items,
  now,
  isError,
  isAdmin,
  onRetry,
  onMarkRead,
  onNavigate,
}: {
  /** Undefined while the first load runs. */
  items: Notification[] | undefined;
  /** When the rows were fetched (for "2h" labels). */
  now: Date;
  isError: boolean;
  isAdmin: boolean;
  onRetry: () => void;
  onMarkRead: (notificationId: string) => void;
  onNavigate: () => void;
}) {
  if (!items) {
    return isError ? (
      <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
        <p>Couldn&apos;t load notifications.</p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      </div>
    ) : (
      <div className="flex justify-center py-10" aria-busy="true">
        <LoaderCircleIcon className="size-5 animate-spin text-muted-foreground" />
        <span className="sr-only" role="status">
          Loading notifications…
        </span>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        size="compact"
        icon={BellIcon}
        title="No notifications yet"
        description={
          isAdmin
            ? "What visitors do on your portfolio will appear here."
            : "You'll see replies, reactions to your comments, and mentions here."
        }
        className="px-4 py-8"
      />
    );
  }

  return (
    <ul>
      {items.map((item) => {
        const Icon = NOTIFICATION_ICONS[item.kind];
        return (
          <li
            key={item.id}
            className={cn(
              "flex items-stretch transition-colors hover:bg-accent",
              item.unread && "bg-primary-soft",
            )}
          >
            <Link
              href={item.href}
              prefetch={false}
              onClick={() => {
                if (item.unread) onMarkRead(item.id);
                onNavigate();
              }}
              className={cn(
                "flex min-w-0 flex-1 items-start gap-3 py-3 pl-4",
                item.unread ? "pr-1" : "pr-4",
              )}
            >
              <div className="relative shrink-0">
                <PersonAvatar
                  name={item.who}
                  src={item.image}
                  className="size-10"
                />
                <span className="absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground">
                  <Icon className="size-2.5" aria-hidden />
                </span>
              </div>
              <div className="min-w-0 flex-1 text-sm">
                <p className="line-clamp-3 break-words">
                  {item.unread && <span className="sr-only">Unread: </span>}
                  <span translate="no" className="font-semibold">
                    {item.who}
                  </span>{" "}
                  {item.text}
                </p>
                {item.quote && (
                  <p
                    translate="no"
                    className="mt-1 line-clamp-2 border-l-2 pl-2 break-words text-muted-foreground"
                  >
                    {item.quote}
                  </p>
                )}
                {item.hidden && (
                  <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                    <EyeOffIcon className="size-3" aria-hidden />
                    Hidden
                  </p>
                )}
              </div>
              <time
                dateTime={item.at}
                className="shrink-0 text-xs text-muted-foreground"
              >
                {timeAgo(item.at, now)}
              </time>
            </Link>
            {item.unread && (
              <div className="flex shrink-0 items-center pr-2">
                <button
                  type="button"
                  onClick={() => onMarkRead(item.id)}
                  aria-label={`Mark notification from ${item.who} as read`}
                  title="Mark as read"
                  className="flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-background/70"
                >
                  <span
                    className="size-2.5 rounded-full bg-primary"
                    aria-hidden
                  />
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
