import type { ReactNode } from "react";
import Link from "next/link";
import { ActivityIcon, EyeOffIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { activityLink, activityText, activityWho } from "../activity";
import { ACTIVITY_ICONS } from "../activity-icons";
import type { ActivityEvent } from "../activity-queries";
import {
  ACTIVITY_FILTERS,
  ADMIN_TIME_ZONE,
  activityHref,
  memberHref,
  type ActivityFilter,
} from "../constants";

/*
 * /admin/activity: filter pills, then rows grouped by day in the owner's
 * time zone. Every row links to the thing itself (see activityLink).
 */

const EMPTY: Record<ActivityFilter, { title: string; description: string }> = {
  all: {
    title: "No activity yet",
    description:
      "Sign-ups, reactions, comments, shares and messages will appear here.",
  },
  reactions: {
    title: "No reactions yet",
    description: "Reactions to your posts will appear here.",
  },
  comments: {
    title: "No comments yet",
    description: "Comments and replies on your posts will appear here.",
  },
  shares: {
    title: "No shares yet",
    description: "Shares of your posts will appear here.",
  },
  messages: {
    title: "No messages yet",
    description: "Contact-form messages and voice calls will appear here.",
  },
  feedback: {
    title: "No feedback yet",
    description: "Feedback from visitors will appear here.",
  },
  members: {
    title: "No members yet",
    description: "People who sign up will appear here.",
  },
};

export function ActivityFilters({ active }: { active: ActivityFilter }) {
  return (
    <nav aria-label="Activity type">
      <ul data-drag-scroll className="no-scrollbar flex gap-2 overflow-x-auto">
        {ACTIVITY_FILTERS.map(({ value, label }) => {
          const current = value === active;
          return (
            <li key={value} className="shrink-0">
              <Link
                href={activityHref(value)}
                aria-current={current ? "page" : undefined}
                scroll={false}
                className={cn(
                  "block rounded-full border px-3 py-1 text-sm font-semibold whitespace-nowrap transition-colors",
                  current
                    ? "border-primary bg-primary-soft text-primary"
                    : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** "YYYY-MM-DD" in the owner's time zone. */
const localDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: ADMIN_TIME_ZONE,
});
const clock = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: ADMIN_TIME_ZONE,
});
// Day keys are plain dates: format them at UTC noon, never shifted
const dayOnly = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const dayWithYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** Today and yesterday as local "YYYY-MM-DD", read on the server. */
export type ActivityDays = { today: string; yesterday: string };

function dayLabel(day: string, { today, yesterday }: ActivityDays) {
  if (day === today) return "Today";
  if (day === yesterday) return "Yesterday";
  const date = new Date(`${day}T12:00:00Z`);
  return day.slice(0, 4) === today.slice(0, 4)
    ? dayOnly.format(date)
    : dayWithYear.format(date);
}

export function ActivityRows({
  filter,
  events,
  days,
  end,
}: {
  filter: ActivityFilter;
  events: ActivityEvent[];
  days: ActivityDays;
  /** Below the list: loads the next batch (`<ListEnd>`). */
  end?: ReactNode;
}) {
  if (events.length === 0) {
    return (
      <div className="rounded-lg bg-card p-4 sm:p-6">
        <EmptyState icon={ActivityIcon} {...EMPTY[filter]} />
      </div>
    );
  }

  // Newest first, so each day's rows are already together
  const groups: { day: string; events: ActivityEvent[] }[] = [];
  for (const event of events) {
    const day = localDay.format(event.at);
    const last = groups.at(-1);
    if (last?.day === day) last.events.push(event);
    else groups.push({ day, events: [event] });
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg bg-card p-4 sm:p-6">
      {groups.map(({ day, events }) => (
        <section key={day} aria-labelledby={`day-${day}`}>
          <h2 id={`day-${day}`} className="mb-1 text-base font-semibold">
            {dayLabel(day, days)}
          </h2>
          <ul>
            {events.map((event) => (
              <ActivityRow key={`${event.kind}-${event.id}`} event={event} />
            ))}
          </ul>
        </section>
      ))}
      {end}
    </div>
  );
}

function ActivityRow({ event }: { event: ActivityEvent }) {
  const Icon = ACTIVITY_ICONS[event.kind];
  const who = activityWho(event);
  const targetHref = activityLink(event);
  const quote =
    (event.kind === "comment" || event.kind === "reply") && event.detail;
  const avatar = (
    <div className="relative shrink-0">
      <PersonAvatar name={who} src={event.image} className="size-10" />
      <span className="absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground">
        <Icon className="size-2.5" aria-hidden />
      </span>
    </div>
  );

  return (
    <li>
      <div className="-mx-2 flex items-start gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-accent">
        {event.userId !== null ? (
          <Link
            href={memberHref(event.userId)}
            aria-label={`View ${who}'s profile`}
            className="shrink-0 rounded-full"
          >
            {avatar}
          </Link>
        ) : (
          avatar
        )}
        <div className="min-w-0 flex-1 text-sm">
          <p className="line-clamp-2">
            {event.userId !== null ? (
              <Link
                href={memberHref(event.userId)}
                className="font-semibold hover:text-primary hover:underline"
              >
                {who}
              </Link>
            ) : (
              <span className="font-semibold">{who}</span>
            )}{" "}
            <Link
              href={targetHref}
              className="text-muted-foreground hover:text-foreground hover:underline"
            >
              {activityText(event)}
            </Link>
          </p>
          <Link href={targetHref} className="block">
            {quote && (
              <p className="mt-1 line-clamp-2 border-l-2 pl-2 break-words text-muted-foreground">
                {quote}
              </p>
            )}
            <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              <time dateTime={event.at.toISOString()}>
                {clock.format(event.at)}
              </time>
              {event.hidden && (
                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 font-semibold">
                  <EyeOffIcon className="size-3" aria-hidden />
                  Hidden
                </span>
              )}
            </p>
          </Link>
        </div>
      </div>
    </li>
  );
}

/** Mirrors the page: heading, pills, then a card of rows. */
export function ActivitySkeleton() {
  return (
    <>
      <div className="space-y-2">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        {[16, 24, 24, 18, 24, 20, 22].map((w, i) => (
          <Skeleton
            key={i}
            className="h-7 shrink-0 rounded-full"
            style={{ width: `${w * 4}px` }}
          />
        ))}
      </div>
      <div className="flex flex-col gap-4 rounded-lg bg-card p-4 sm:p-6">
        <Skeleton className="h-5 w-16" />
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="flex items-start gap-3">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
