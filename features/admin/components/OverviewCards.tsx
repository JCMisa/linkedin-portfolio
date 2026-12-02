import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  DownloadIcon,
  EyeIcon,
  BotIcon,
  CheckCircle2Icon,
  CircleDotIcon,
  FileTextIcon,
  InboxIcon,
  LoaderIcon,
  MailIcon,
  MessageCircleIcon,
  MessageSquareQuoteIcon,
  MinusIcon,
  SendIcon,
  StarIcon,
  ThumbsUpIcon,
  UserPlusIcon,
  type LucideIcon,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { StarRatingDisplay } from "@/features/feedback/components/StarRatingDisplay";
import { topicLabel } from "@/features/concerns/constants";
import { cn } from "@/lib/utils";
import { ADMIN_RANGES, inboxHref, type AdminRange } from "../constants";
import type { ActivityItem, AdminOverview, PeriodCount } from "../queries";

export const fmt = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, word: string) =>
  `${fmt(n)} ${word}${n === 1 ? "" : "s"}`;

/** Shared card surface + heading. */
export function Panel({
  id,
  title,
  description,
  action,
  children,
  className,
}: {
  id: string;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn("rounded-lg bg-card p-4 sm:p-6", className)}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="text-base font-semibold">
            {title}
          </h2>
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Header                                                                    */
/* ------------------------------------------------------------------------ */

/**
 * 7 / 30 / 90 days, as links (the page re-renders on the server). `href`
 * builds each link, so a page keeps its own other settings (like a sort).
 */
export function RangeTabs({
  range,
  href,
}: {
  range: AdminRange;
  href: (range: AdminRange) => string;
}) {
  return (
    <nav aria-label="Date range">
      <ul className="flex rounded-full border bg-card p-1">
        {ADMIN_RANGES.map((r) => (
          <li key={r}>
            <Link
              href={href(r)}
              aria-current={r === range ? "page" : undefined}
              scroll={false}
              className={cn(
                "block rounded-full px-3 py-1 text-sm font-semibold transition-colors",
                r === range
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {r} days
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ------------------------------------------------------------------------ */
/* Stat tiles                                                                */
/* ------------------------------------------------------------------------ */

function Delta({ count, range }: { count: PeriodCount; range: AdminRange }) {
  const diff = count.current - count.previous;
  const Icon =
    diff > 0 ? ArrowUpRightIcon : diff < 0 ? ArrowDownRightIcon : MinusIcon;
  const text =
    diff === 0
      ? "Same as prior period"
      : `${diff > 0 ? "+" : "−"}${fmt(Math.abs(diff))} vs prior period`;
  return (
    <p
      title={`Compared with the ${range} days before`}
      className={cn(
        "flex items-center gap-1 text-xs",
        diff > 0
          ? "text-success"
          : diff < 0
            ? "text-destructive"
            : "text-muted-foreground",
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">{text}</span>
    </p>
  );
}

export function StatTile({
  icon: Icon,
  label,
  count,
  range,
  also,
}: {
  icon: LucideIcon;
  label: string;
  count: PeriodCount;
  range: AdminRange;
  /** A related number shown beside the main one ("4 downloads"). */
  also?: { count: PeriodCount; unit: string };
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-lg bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm text-muted-foreground">{label}</p>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <p className="flex flex-wrap items-baseline gap-x-2 text-2xl font-semibold tabular-nums">
        {fmt(count.current)}
        {also && (
          <span className="text-sm font-normal text-muted-foreground">
            · {fmt(also.count.current)} {also.unit}
          </span>
        )}
      </p>
      <div className="space-y-0.5">
        <Delta count={count} range={range} />
        <p className="text-xs text-muted-foreground">
          {fmt(count.total)} all time
        </p>
      </div>
    </div>
  );
}

export const STAT_ICONS = {
  members: UserPlusIcon,
  reactions: ThumbsUpIcon,
  comments: MessageCircleIcon,
  shares: SendIcon,
  messages: MailIcon,
  views: EyeIcon,
  downloads: DownloadIcon,
} as const;

/* ------------------------------------------------------------------------ */
/* Bars                                                                      */
/* ------------------------------------------------------------------------ */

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
          <div className="flex items-baseline justify-between gap-3 text-sm">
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

/* ------------------------------------------------------------------------ */
/* Needs attention                                                           */
/* ------------------------------------------------------------------------ */

export function NeedsAttention({ data }: { data: AdminOverview }) {
  const items = [
    {
      icon: MessageSquareQuoteIcon,
      label: "Feedback to review",
      count: data.feedback.byStatus.pending,
      href: "/admin/feedback",
    },
    {
      icon: InboxIcon,
      label: "New messages",
      count: data.concernStatus.new,
      href: inboxHref({ status: "new", type: "form" }),
    },
    {
      icon: BotIcon,
      label: "Voice calls to review",
      count: data.voice.unreviewed,
      href: inboxHref({ status: "new", type: "voice" }),
    },
    {
      icon: LoaderIcon,
      label: "Messages in progress",
      count: data.concernStatus.in_progress,
      href: inboxHref({ status: "in_progress", type: "form" }),
    },
  ];
  const clear = items.every((i) => i.count === 0);

  return (
    <Panel
      id="attention-heading"
      title="Needs your attention"
      description="Everything waiting on you, all time."
    >
      {clear ? (
        <EmptyState
          size="compact"
          icon={CheckCircle2Icon}
          title="You're all caught up"
          description="New feedback and messages will show up here."
        />
      ) : (
        <ul className="divide-y">
          {items.map(({ icon: Icon, label, count, href }) => {
            const row = (
              <>
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-md",
                    count
                      ? "bg-primary-soft text-primary"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">{label}</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-sm font-semibold tabular-nums",
                    count
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {fmt(count)}
                </span>
              </>
            );
            return (
              <li key={label}>
                <Link
                  href={href}
                  className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-accent"
                >
                  {row}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------------ */
/* Resumes                                                                   */
/* ------------------------------------------------------------------------ */

export function ResumePerformance({ data }: { data: AdminOverview }) {
  const max = Math.max(
    1,
    ...data.resumes.flatMap((r) => [r.views, r.downloads]),
  );

  return (
    <Panel
      id="resumes-heading"
      title="Resume performance"
      description={`Views and downloads per resume, last ${data.range} days.`}
    >
      {data.resumes.length === 0 ? (
        <EmptyState
          size="compact"
          icon={FileTextIcon}
          title="No resumes yet"
          description="Add one from your profile."
        />
      ) : (
        <ul className="space-y-4">
          {data.resumes.map((r) => (
            <li key={r.id} className="space-y-2">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <span className="truncate">{r.title}</span>
                {r.isDefault && (
                  <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
                    Default
                  </span>
                )}
              </p>
              {(
                [
                  ["Views", r.views, "bg-primary-300"],
                  ["Downloads", r.downloads, "bg-primary"],
                ] as const
              ).map(([label, value, color]) => (
                <div key={label} className="flex items-center gap-3 text-xs">
                  <span className="w-20 shrink-0 text-muted-foreground">
                    {label}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn("h-full rounded-full", color)}
                      style={{ width: `${(value / max) * 100}%` }}
                    />
                  </div>
                  <span className="w-10 shrink-0 text-right font-semibold tabular-nums">
                    {fmt(value)}
                  </span>
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------------ */
/* Messages                                                                  */
/* ------------------------------------------------------------------------ */

const STATUS_PARTS = [
  {
    key: "new",
    label: "New",
    icon: CircleDotIcon,
    bar: "bg-warning",
    text: "text-warning",
  },
  {
    key: "in_progress",
    label: "In progress",
    icon: LoaderIcon,
    bar: "bg-primary",
    text: "text-primary",
  },
  {
    key: "resolved",
    label: "Resolved",
    icon: CheckCircle2Icon,
    bar: "bg-success",
    text: "text-success",
  },
] as const;

export function MessagesBreakdown({ data }: { data: AdminOverview }) {
  const total = STATUS_PARTS.reduce(
    (sum, p) => sum + data.concernStatus[p.key],
    0,
  );

  return (
    <Panel
      id="messages-heading"
      title="Messages"
      description="Contact form backlog and what people write about."
    >
      <div className="space-y-5">
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            <span className="text-2xl font-semibold text-foreground tabular-nums">
              {fmt(total)}
            </span>{" "}
            from the contact form · {fmt(data.voice.total)} voice calls
          </p>
          {total > 0 && (
            <div
              className="flex h-3 gap-0.5 overflow-hidden rounded-full"
              aria-hidden
            >
              {STATUS_PARTS.map((p) =>
                data.concernStatus[p.key] ? (
                  <div
                    key={p.key}
                    className={cn(
                      "h-full first:rounded-l-full last:rounded-r-full",
                      p.bar,
                    )}
                    style={{
                      width: `${(data.concernStatus[p.key] / total) * 100}%`,
                    }}
                  />
                ) : null,
              )}
            </div>
          )}
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {STATUS_PARTS.map(({ key, label, icon: Icon, text }) => (
              <li key={key} className="flex items-center gap-1.5">
                <Icon className={cn("size-3.5", text)} aria-hidden />
                <span className="text-muted-foreground">{label}</span>
                <span className="font-semibold tabular-nums">
                  {fmt(data.concernStatus[key])}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3 border-t pt-4">
          <h3 className="text-sm font-semibold">
            Topics, last {data.range} days
          </h3>
          {data.topics.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No messages in this period.
            </p>
          ) : (
            <BarList
              items={data.topics.map((t) => ({
                key: t.topic,
                label: topicLabel(t.topic),
                value: t.count,
              }))}
            />
          )}
        </div>
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------------ */
/* Feedback                                                                  */
/* ------------------------------------------------------------------------ */

export function FeedbackSummary({ data }: { data: AdminOverview }) {
  const { byStatus, ratings, average } = data.feedback;
  const total = byStatus.pending + byStatus.approved + byStatus.rejected;

  return (
    <Panel
      id="feedback-heading"
      title="Feedback"
      description="Ratings from every submission, all time."
    >
      {total === 0 ? (
        <EmptyState
          size="compact"
          icon={StarIcon}
          title="No feedback yet"
          description="Visitors can leave it from your profile."
        />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <p className="text-4xl font-semibold tabular-nums">
              {average!.toFixed(1)}
            </p>
            <div className="space-y-1">
              <StarRatingDisplay rating={Math.round(average!)} />
              <p className="text-xs text-muted-foreground">
                {fmt(total)} {total === 1 ? "review" : "reviews"} ·{" "}
                {fmt(byStatus.approved)} published · {fmt(byStatus.pending)}{" "}
                pending
              </p>
            </div>
          </div>
          <BarList
            items={ratings.map((r) => ({
              key: String(r.rating),
              label: (
                <span className="flex items-center gap-1">
                  {r.rating}
                  <StarIcon
                    className="size-3 fill-muted-foreground text-muted-foreground"
                    aria-hidden
                  />
                  <span className="sr-only">stars</span>
                </span>
              ),
              value: r.count,
            }))}
          />
        </div>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------------ */
/* Projects                                                                  */
/* ------------------------------------------------------------------------ */

export function TopProjects({ data }: { data: AdminOverview }) {
  return (
    <Panel
      id="projects-heading"
      title="Most engaged projects"
      description={`Reactions, comments and shares, last ${data.range} days.`}
    >
      {data.topProjects.length === 0 ? (
        <EmptyState
          size="compact"
          icon={ThumbsUpIcon}
          title="No engagement in this period"
          description="Try a longer date range."
        />
      ) : (
        <BarList
          items={data.topProjects.map((p) => ({
            key: p.id,
            label: (
              <Link
                href={`/projects/${p.id}`}
                className="hover:text-primary hover:underline"
              >
                {p.title}
              </Link>
            ),
            value: p.reactions + p.comments + p.shares,
            hint: [
              plural(p.reactions, "reaction"),
              plural(p.comments, "comment"),
              plural(p.shares, "share"),
            ].join(" · "),
          }))}
        />
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------------ */
/* Activity                                                                  */
/* ------------------------------------------------------------------------ */

const KIND_ICON: Record<ActivityItem["kind"], LucideIcon> = {
  member: UserPlusIcon,
  reaction: ThumbsUpIcon,
  comment: MessageCircleIcon,
  share: SendIcon,
  message: MailIcon,
  feedback: StarIcon,
  voice: BotIcon,
};

const relative = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
export function timeAgo(at: Date, now: Date) {
  const minutes = Math.round((now.getTime() - at.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return relative.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return relative.format(-hours, "hour");
  const days = Math.round(hours / 24);
  if (days < 30) return relative.format(-days, "day");
  return at.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function RecentActivity({ data }: { data: AdminOverview }) {
  return (
    <Panel id="activity-heading" title="Latest activity">
      {data.activity.length === 0 ? (
        <EmptyState
          size="compact"
          title="Nothing yet"
          description="Sign-ups, reactions, comments and messages will appear here."
        />
      ) : (
        <ul className="space-y-4">
          {data.activity.map((item) => {
            const Icon = KIND_ICON[item.kind];
            return (
              <li key={item.id} className="flex items-start gap-3">
                <div className="relative">
                  <PersonAvatar
                    name={item.who}
                    src={item.image}
                    className="size-9"
                  />
                  <span className="absolute -right-1.5 -bottom-1.5 flex size-4.5 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground">
                    <Icon className="size-2.5" aria-hidden />
                  </span>
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="line-clamp-2">
                    <span className="font-semibold">{item.who}</span>{" "}
                    <span className="text-muted-foreground">{item.text}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <time dateTime={item.at.toISOString()}>
                      {timeAgo(item.at, data.generatedAt)}
                    </time>
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
