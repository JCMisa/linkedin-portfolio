import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangleIcon,
  BotIcon,
  CheckCircle2Icon,
  GaugeIcon,
  MessageSquareIcon,
  ShieldAlertIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { fmt } from "@/components/shared/BarList";
import { EmptyState } from "@/components/shared/EmptyState";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CHAT_OUTCOME_LABELS,
  CHAT_OUTCOMES,
  type ChatOutcome,
} from "@/features/chatbot/constants";
import { cn } from "@/lib/utils";
import type { ChatbotAnalyticsData, ChatbotLogItem } from "../chatbot-queries";
import {
  ADMIN_TIME_ZONE,
  CHATBOT_OUTCOME_FILTERS,
  chatbotHref,
  memberHref,
  type AdminRange,
  type ChatbotOutcomeFilter,
} from "../constants";
import { Panel, StatTile } from "./OverviewCards";
import { TrendChart } from "./TrendChart";

const OUTCOME_STYLE: Record<ChatOutcome, string> = {
  answered: "bg-success/15 text-success",
  refused: "bg-secondary text-secondary-foreground",
  rate_limited: "bg-primary-soft text-primary",
  error: "bg-destructive/15 text-destructive",
};

const OUTCOME_METRICS: {
  key: ChatOutcome;
  label: string;
  unit: string;
  icon: LucideIcon;
}[] = [
  {
    key: "answered",
    label: "Answered",
    unit: "answered",
    icon: CheckCircle2Icon,
  },
  {
    key: "refused",
    label: "Refused",
    unit: "refused",
    icon: ShieldAlertIcon,
  },
  {
    key: "rate_limited",
    label: "Rate limited",
    unit: "rate limited",
    icon: GaugeIcon,
  },
  {
    key: "error",
    label: "Errors",
    unit: "errors",
    icon: AlertTriangleIcon,
  },
];

const askedFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: ADMIN_TIME_ZONE,
});

/** Windowed chatbot KPIs + unique chatters + today's Manila global Redis cap. */
export function ChatbotStatTiles({ data }: { data: ChatbotAnalyticsData }) {
  const { range, totals, uniqueChatters, todayGlobalUsed, todayGlobalLimit } =
    data;
  const pct = Math.min(
    100,
    Math.round((todayGlobalUsed / Math.max(1, todayGlobalLimit)) * 100),
  );

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
      {OUTCOME_METRICS.map((m) => (
        <StatTile
          key={m.key}
          icon={m.icon}
          label={m.label}
          count={totals[m.key]}
          range={range}
        />
      ))}
      <StatTile
        icon={UsersIcon}
        label="Unique chatters"
        count={uniqueChatters}
        range={range}
      />
      <div className="flex min-w-0 flex-col gap-2 rounded-lg bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm text-muted-foreground">
            Today&apos;s global cap
          </p>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
            <BotIcon className="size-4" aria-hidden />
          </span>
        </div>
        <p className="flex flex-wrap items-baseline gap-x-1.5 text-2xl font-semibold tabular-nums">
          {fmt(todayGlobalUsed)}
          <span className="text-sm font-normal text-muted-foreground">
            / {fmt(todayGlobalLimit)}
          </span>
        </p>
        <div className="space-y-0.5">
          <p className="text-xs text-muted-foreground">
            {pct}% of daily Redis cap
          </p>
          <p className="text-xs text-muted-foreground">
            Resets Manila midnight
          </p>
        </div>
      </div>
    </div>
  );
}

/** Daily chatbot turns by outcome, or an empty state when quiet. */
export function ChatbotTrend({ data }: { data: ChatbotAnalyticsData }) {
  const quiet = CHAT_OUTCOMES.every((k) => data.totals[k].current === 0);
  if (quiet) {
    const allTime = CHAT_OUTCOMES.reduce(
      (sum, k) => sum + data.totals[k].total,
      0,
    );
    return (
      <Panel id="chatbot-trend-heading" title="Daily chatbot activity">
        <EmptyState
          size="compact"
          icon={BotIcon}
          title={`No chatbot turns in the last ${data.range} days`}
          description={
            allTime > 0
              ? `${fmt(allTime)} turns recorded all time. Try a longer date range.`
              : "Visitor questions to JCM AI will show up here."
          }
        />
      </Panel>
    );
  }

  return (
    <TrendChart
      key={data.range}
      days={data.days}
      title="Daily chatbot activity"
      series={OUTCOME_METRICS.map((m) => ({
        key: m.key,
        label: m.label,
        unit: m.unit,
        values: data.daily[m.key],
        total: data.totals[m.key].current,
      }))}
    />
  );
}

/** Outcome filter pills for the recent questions list. */
export function ChatbotOutcomeFilters({
  range,
  active,
}: {
  range: AdminRange;
  active: ChatbotOutcomeFilter;
}) {
  return (
    <nav aria-label="Chatbot outcome filter">
      <ul data-drag-scroll className="no-scrollbar flex gap-2 overflow-x-auto">
        {CHATBOT_OUTCOME_FILTERS.map(({ value, label }) => {
          const current = value === active;
          return (
            <li key={value} className="shrink-0">
              <Link
                href={chatbotHref(range, value)}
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

/** Recent visitor questions with links to each member's admin profile. */
export function ChatbotLogsRows({
  items,
  outcome,
  end,
}: {
  items: ChatbotLogItem[];
  outcome: ChatbotOutcomeFilter;
  end?: ReactNode;
}) {
  if (items.length === 0) {
    return (
      <Panel id="chatbot-logs-heading" title="Recent questions">
        <EmptyState
          size="compact"
          icon={MessageSquareIcon}
          title={
            outcome === "all"
              ? "No chatbot questions yet"
              : `No ${CHAT_OUTCOME_LABELS[outcome].toLowerCase()} questions`
          }
          description="Visitor questions appear here unless the visitor deletes them."
        />
      </Panel>
    );
  }

  return (
    <Panel
      id="chatbot-logs-heading"
      title="Recent questions"
      description="Non-owner questions, newest first. Deleted questions leave this list."
    >
      <ul className="divide-y">
        {items.map((item) => {
          const askedAt =
            item.createdAt instanceof Date
              ? item.createdAt
              : new Date(item.createdAt);
          return (
            <li key={item.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-start gap-3">
                <PersonAvatar
                  name={item.userName}
                  src={item.userImage}
                  className="size-9 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Link
                      href={memberHref(item.userId)}
                      className="truncate text-sm font-semibold hover:text-primary hover:underline"
                    >
                      {item.userName}
                    </Link>
                    <span
                      className={cn(
                        "inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
                        OUTCOME_STYLE[item.outcome],
                      )}
                    >
                      {CHAT_OUTCOME_LABELS[item.outcome]}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {askedFormat.format(askedAt)}
                    </span>
                  </div>
                  <p className="text-sm break-words text-foreground">
                    {item.question}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {end}
    </Panel>
  );
}

/** Loading skeleton for /admin/chatbot. */
export function ChatbotSkeleton() {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-9 w-52 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-80 w-full rounded-lg" />
      <div className="space-y-3 rounded-lg bg-card p-5">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    </>
  );
}
