import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  EyeOffIcon,
  FolderOpenIcon,
  SearchXIcon,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  POST_SORTS,
  POSTS_VIEWS,
  postHref,
  postsHref,
  postsViewHref,
  type AdminRange,
  type PostSort,
  type PostsView,
} from "../constants";
import type { PostAnalyticsRow, PostStat } from "../posts-queries";
import { fmt } from "@/components/shared/BarList";
import { timeAgo } from "./OverviewCards";

type Metric = {
  label: string;
  sort: PostSort;
  value: (p: PostAnalyticsRow) => PostStat;
};

/** The five things counted per post, in the order they're shown. */
const METRICS: Metric[] = [
  { label: "Impressions", sort: "impressions", value: (p) => p.impressions },
  { label: "Reactions", sort: "reactions", value: (p) => p.reactions },
  { label: "Comments", sort: "comments", value: (p) => p.comments },
  { label: "Replies", sort: "replies", value: (p) => p.replies },
  { label: "Shares", sort: "shares", value: (p) => p.shares },
];

/** ▲ 3 / ▼ 2 against the window before; nothing when unchanged. */
function Change({ current, previous }: { current: number; previous: number }) {
  const diff = current - previous;
  if (diff === 0) return null;
  const Icon = diff > 0 ? ArrowUpRightIcon : ArrowDownRightIcon;
  return (
    <span
      title="Compared with the period before"
      className={cn(
        "inline-flex items-center text-xs",
        diff > 0 ? "text-success" : "text-destructive",
      )}
    >
      <Icon className="size-3" aria-hidden />
      {fmt(Math.abs(diff))}
      <span className="sr-only">
        {diff > 0 ? " more" : " fewer"} than the period before
      </span>
    </span>
  );
}

/** A number with its change, e.g. "12 ▲3". */
function Figure({ current, previous }: { current: number; previous: number }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 tabular-nums">
      <span className={cn(current === 0 && "text-muted-foreground")}>
        {fmt(current)}
      </span>
      <Change current={current} previous={previous} />
    </span>
  );
}

function Thumb({ post }: { post: PostAnalyticsRow }) {
  return (
    <Image
      src={post.image || "/empty-img.webp"}
      alt=""
      width={56}
      height={42}
      className="h-10.5 w-14 shrink-0 rounded-md bg-muted object-cover"
    />
  );
}

function PostTitle({
  post,
  range,
}: {
  post: PostAnalyticsRow;
  range: AdminRange;
}) {
  return (
    <div className="min-w-0">
      <Link
        href={postHref(post.id, range)}
        className="line-clamp-2 text-sm font-semibold hover:text-primary hover:underline"
      >
        {post.title}
      </Link>
      {post.hidden > 0 && (
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <EyeOffIcon className="size-3" aria-hidden />
          {fmt(post.hidden)} hidden {post.hidden === 1 ? "comment" : "comments"}
        </p>
      )}
    </div>
  );
}

const latest = (post: PostAnalyticsRow, now: Date) =>
  post.lastActivity ? timeAgo(post.lastActivity, now) : "No activity";

/** One link per sort order: how the cards are ordered below xl. */
function SortPills({ range, sort }: { range: AdminRange; sort: PostSort }) {
  return (
    <nav aria-label="Sort posts by" className="xl:hidden">
      <ul
        data-drag-scroll
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0"
      >
        {POST_SORTS.map((s) => (
          <li key={s.value} className="shrink-0">
            <Link
              href={postsHref(range, s.value)}
              scroll={false}
              aria-current={s.value === sort ? "true" : undefined}
              className={cn(
                "block rounded-full border px-3 py-1 text-sm font-semibold transition-colors",
                s.value === sort
                  ? "border-primary bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {s.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A column header that sorts by that column. */
function SortHeader({
  label,
  sort,
  current,
  range,
  align = "right",
}: {
  label: string;
  sort: PostSort;
  current: PostSort;
  range: AdminRange;
  align?: "left" | "right";
}) {
  const active = sort === current;
  return (
    <th
      scope="col"
      aria-sort={active ? "descending" : undefined}
      className={cn(
        "px-2 py-2.5 font-semibold whitespace-nowrap",
        align === "right" && "text-right",
      )}
    >
      <Link
        href={postsHref(range, sort)}
        scroll={false}
        className={cn(
          "rounded-sm hover:text-foreground",
          active ? "text-primary" : "text-muted-foreground",
        )}
      >
        {label}
        {active && <span aria-hidden> ↓</span>}
        <span className="sr-only">
          {active ? ", sorted high to low" : ", sort high to low"}
        </span>
      </Link>
    </th>
  );
}

/**
 * Every project with its numbers for the chosen range: a table from xl up,
 * cards below (the admin sidebar leaves a table too little room).
 */
export function PostsTable({
  posts,
  range,
  sort,
  generatedAt,
}: {
  posts: PostAnalyticsRow[];
  range: AdminRange;
  sort: PostSort;
  generatedAt: Date;
}) {
  if (posts.length === 0) {
    return (
      <EmptyState
        icon={FolderOpenIcon}
        title="No projects yet"
        description="Projects you post will show up here."
        className="rounded-lg bg-card"
      />
    );
  }
  if (posts.every((p) => p.windowTotal === 0 && p.impressions.current === 0)) {
    return (
      <EmptyState
        icon={SearchXIcon}
        title="No activity in this period"
        description="Nobody viewed, reacted, commented or shared. Try a longer date range."
        className="rounded-lg bg-card"
      />
    );
  }

  return (
    <>
      <SortPills range={range} sort={sort} />

      {/* Cards: phones, tablets and small laptops */}
      <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
        {posts.map((post) => (
          <li key={post.id} className="min-w-0 rounded-lg bg-card p-4">
            <div className="flex items-start gap-3">
              <Thumb post={post} />
              <PostTitle post={post} range={range} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-sm sm:grid-cols-5">
              {METRICS.map((m) => {
                const stat = m.value(post);
                return (
                  <div key={m.label} className="min-w-0">
                    <dt className="truncate text-xs text-muted-foreground">
                      {m.label}
                    </dt>
                    <dd className="font-semibold">
                      <Figure current={stat.current} previous={stat.previous} />
                    </dd>
                  </div>
                );
              })}
            </dl>
            <p className="mt-3 flex flex-wrap items-baseline gap-x-3 border-t pt-3 text-xs text-muted-foreground">
              <span>
                <span className="font-semibold text-foreground">
                  <Figure
                    current={post.windowTotal}
                    previous={post.windowPrevious}
                  />
                </span>{" "}
                in {range} days
              </span>
              <span>{fmt(post.allTime)} all time</span>
              <span>Latest: {latest(post, generatedAt)}</span>
            </p>
          </li>
        ))}
      </ul>

      {/* Table: wide screens */}
      <div className="hidden overflow-hidden rounded-lg bg-card xl:block">
        <table className="w-full text-sm">
          <caption className="sr-only">
            Posts with impressions, reactions, comments, replies and shares in
            the last {range} days
          </caption>
          <thead className="border-b text-xs">
            <tr>
              <th
                scope="col"
                className="px-4 py-2.5 text-left font-semibold text-muted-foreground"
              >
                Post
              </th>
              {METRICS.map((m) => (
                <SortHeader
                  key={m.label}
                  label={m.label}
                  sort={m.sort}
                  current={sort}
                  range={range}
                />
              ))}
              <SortHeader
                label="Total"
                sort="engagement"
                current={sort}
                range={range}
              />
              <SortHeader
                label="All time"
                sort="allTime"
                current={sort}
                range={range}
              />
              <SortHeader
                label="Latest"
                sort="recent"
                current={sort}
                range={range}
              />
            </tr>
          </thead>
          <tbody className="divide-y">
            {posts.map((post) => (
              <tr key={post.id}>
                <th scope="row" className="px-4 py-3 text-left font-normal">
                  <div className="flex items-center gap-3">
                    <Thumb post={post} />
                    <PostTitle post={post} range={range} />
                  </div>
                </th>
                {METRICS.map((m) => {
                  const stat = m.value(post);
                  return (
                    <td key={m.label} className="px-2 py-3 text-right">
                      <Figure current={stat.current} previous={stat.previous} />
                    </td>
                  );
                })}
                <td className="px-2 py-3 text-right font-semibold">
                  <Figure
                    current={post.windowTotal}
                    previous={post.windowPrevious}
                  />
                </td>
                <td className="px-2 py-3 text-right tabular-nums">
                  {fmt(post.allTime)}
                </td>
                <td className="px-2 py-3 text-right whitespace-nowrap text-muted-foreground">
                  {latest(post, generatedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Posts | Hidden comments, with how many are hidden. */
export function PostsViewTabs({
  active,
  hiddenCount,
}: {
  active: PostsView;
  hiddenCount: number;
}) {
  return (
    <nav aria-label="Posts view" className="border-b">
      <ul className="-mb-px flex gap-1">
        {POSTS_VIEWS.map(({ value, label }) => {
          const current = value === active;
          return (
            <li key={value}>
              <Link
                href={postsViewHref(value)}
                aria-current={current ? "page" : undefined}
                scroll={false}
                className={cn(
                  "flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors",
                  current
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
                {value === "hidden" && hiddenCount > 0 && (
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] leading-none text-muted-foreground tabular-nums">
                    {fmt(hiddenCount)}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The Posts page while its numbers load. */
export function PostsSkeleton() {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-9 w-52 rounded-full" />
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} className="h-36 w-full rounded-lg xl:h-17" />
        ))}
      </div>
    </>
  );
}
