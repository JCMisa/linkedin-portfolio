import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  EyeIcon,
  MessageCircleIcon,
  ReplyIcon,
  SendIcon,
  ThumbsUpIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  REACTION_LABELS,
  SHARE_CHANNEL_LABELS,
  type ShareChannel,
} from "@/features/projects/constants";
import { ReactionIcon } from "@/features/projects/components/ReactionIcon";
import {
  ADMIN_TIME_ZONE,
  DEFAULT_POST_SORT,
  memberHref,
  postsHref,
  type AdminRange,
} from "../constants";
import type { PostAnalytics, PostEngager, PostMetric } from "../posts-queries";
import { EditPostButton } from "./EditPostButton";
import { BarList, fmt } from "@/components/shared/BarList";
import { Panel, StatTile } from "./OverviewCards";
import { TrendChart } from "./TrendChart";

const plural = (n: number, word: string) =>
  `${fmt(n)} ${word}${n === 1 ? "" : "s"}`;

const postedOn = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: ADMIN_TIME_ZONE,
});

/** The five things counted per post, in the order they're shown. */
export const POST_METRICS: {
  key: PostMetric;
  label: string;
  unit: string;
  icon: LucideIcon;
}[] = [
  {
    key: "impressions",
    label: "Impressions",
    unit: "impressions",
    icon: EyeIcon,
  },
  {
    key: "reactions",
    label: "Reactions",
    unit: "reactions",
    icon: ThumbsUpIcon,
  },
  {
    key: "comments",
    label: "Comments",
    unit: "comments",
    icon: MessageCircleIcon,
  },
  { key: "replies", label: "Replies", unit: "replies", icon: ReplyIcon },
  { key: "shares", label: "Shares", unit: "shares", icon: SendIcon },
];

/** "More…" in the share menu is the phone's own share sheet. */
const channelLabel = (channel: ShareChannel) =>
  channel === "native" ? "Phone share sheet" : SHARE_CHANNEL_LABELS[channel];

/** Back link, picture, title, and the post's own links. */
export function PostHeader({
  data,
  range,
}: {
  data: PostAnalytics;
  range: AdminRange;
}) {
  const { project } = data;
  return (
    <div className="flex flex-col gap-3">
      <Link
        href={postsHref(range, DEFAULT_POST_SORT)}
        className="flex w-fit items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden />
        All posts
      </Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
          <Image
            src={project.image || "/empty-img.webp"}
            alt=""
            width={96}
            height={72}
            className="h-12 w-16 shrink-0 rounded-md bg-muted object-cover sm:h-18 sm:w-24"
          />
          <div className="min-w-0">
            <h1 className="line-clamp-2 text-2xl font-semibold">
              {project.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              Posted {postedOn.format(project.createdAt)} · last {range} days
              (Philippine time), compared with the {range} days before.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            href={`/projects/${project.id}`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <ArrowUpRightIcon aria-hidden />
            View post
          </Link>
          <EditPostButton project={project} />
        </div>
      </div>
    </div>
  );
}

/** One tile per metric: this window, the change, and all time. */
export function PostStatTiles({
  data,
  range,
}: {
  data: PostAnalytics;
  range: AdminRange;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {POST_METRICS.map((m) => (
        <StatTile
          key={m.key}
          icon={m.icon}
          label={m.label}
          count={data.totals[m.key]}
          range={range}
        />
      ))}
    </div>
  );
}

/** Daily activity, or a note when nothing happened in the window. */
export function PostTrend({
  data,
  range,
}: {
  data: PostAnalytics;
  range: AdminRange;
}) {
  const quiet = POST_METRICS.every((m) => data.totals[m.key].current === 0);
  if (quiet) {
    const allTime = POST_METRICS.reduce(
      (n, m) => n + data.totals[m.key].total,
      0,
    );
    return (
      <Panel id="post-trend-heading" title="Daily activity">
        <EmptyState
          size="compact"
          title={`No activity in the last ${range} days`}
          description={
            allTime > 0
              ? `It has ${fmt(allTime)} impressions, reactions, comments and shares all time. Try a longer date range.`
              : "Nobody has viewed, reacted, commented or shared yet."
          }
        />
      </Panel>
    );
  }
  return (
    <TrendChart
      key={range}
      days={data.days}
      series={POST_METRICS.map((m) => ({
        key: m.key,
        label: m.label,
        unit: m.unit,
        values: data.daily[m.key],
        total: data.totals[m.key].current,
      }))}
    />
  );
}

export function ReactionTypes({
  data,
  range,
}: {
  data: PostAnalytics;
  range: AdminRange;
}) {
  return (
    <Panel
      id="reaction-types-heading"
      title="Reactions by type"
      description={`Last ${range} days, with all-time totals.`}
    >
      {data.reactionTypes.length === 0 ? (
        <EmptyState
          size="compact"
          icon={ThumbsUpIcon}
          title="No reactions yet"
          description="Reactions on this post will show up here."
        />
      ) : (
        <BarList
          items={data.reactionTypes.map((r) => ({
            key: r.type,
            label: (
              <span className="flex items-center gap-2">
                <ReactionIcon type={r.type} className="size-4" />
                {REACTION_LABELS[r.type]}
              </span>
            ),
            value: r.current,
            hint: `${fmt(r.total)} all time`,
          }))}
        />
      )}
    </Panel>
  );
}

export function ShareChannels({
  data,
  range,
}: {
  data: PostAnalytics;
  range: AdminRange;
}) {
  return (
    <Panel
      id="share-channels-heading"
      title="Shares by channel"
      description={`Last ${range} days, with all-time totals.`}
    >
      {data.channels.length === 0 ? (
        <EmptyState
          size="compact"
          icon={SendIcon}
          title="No shares yet"
          description="Shares from the post's Share menu will show up here."
        />
      ) : (
        <BarList
          items={data.channels.map((c) => ({
            key: c.channel,
            label: channelLabel(c.channel),
            value: c.current,
            hint: [
              c.current > 0 &&
                `${fmt(c.signedIn)} signed in · ${fmt(c.current - c.signedIn)} anonymous`,
              `${fmt(c.total)} all time`,
            ]
              .filter(Boolean)
              .join(" · "),
          }))}
        />
      )}
    </Panel>
  );
}

/** "😆 Funny · 1 comment · 2 replies". */
function EngagerParts({ engager: e }: { engager: PostEngager }) {
  const parts = [
    e.comments > 0 && plural(e.comments, "comment"),
    e.replies > 0 &&
      `${fmt(e.replies)} ${e.replies === 1 ? "reply" : "replies"}`,
    e.shares > 0 && plural(e.shares, "share"),
  ].filter(Boolean);
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
      {e.reaction && (
        <span className="inline-flex items-center gap-1">
          <ReactionIcon type={e.reaction} className="size-3.5" />
          {REACTION_LABELS[e.reaction]}
          {parts.length > 0 && <span aria-hidden>·</span>}
        </span>
      )}
      {parts.join(" · ")}
    </p>
  );
}

export function TopEngagers({
  data,
  range,
}: {
  data: PostAnalytics;
  range: AdminRange;
}) {
  return (
    <Panel
      id="engagers-heading"
      title="Most active people"
      description={`Reactions, comments, replies and shares, last ${range} days.`}
    >
      {data.engagers.length === 0 ? (
        <EmptyState
          size="compact"
          icon={UsersIcon}
          title="Nobody in this period"
          description="Signed-in people who react, comment or share will show up here."
        />
      ) : (
        <ol className="space-y-4">
          {data.engagers.map((e) => (
            <li key={e.id} className="flex items-center gap-3">
              <PersonAvatar name={e.name} src={e.image} className="size-9" />
              <div className="min-w-0 flex-1">
                <Link
                  href={memberHref(e.id)}
                  className="block truncate text-sm font-semibold hover:text-primary hover:underline"
                >
                  {e.name}
                </Link>
                <EngagerParts engager={e} />
              </div>
              <span
                className="shrink-0 text-sm font-semibold tabular-nums"
                title="Things they did in this period"
              >
                {fmt(e.total)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

/** The post page while its numbers load. */
export function PostDetailSkeleton() {
  return (
    <>
      <Skeleton className="h-4 w-20" />
      <div className="flex items-center gap-4">
        <Skeleton className="h-18 w-24 rounded-md" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      </div>
      <Skeleton className="h-9 w-52 rounded-full" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-80 w-full rounded-lg" />
      <div className="grid gap-4 xl:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-64 w-full rounded-lg" />
        ))}
      </div>
    </>
  );
}
