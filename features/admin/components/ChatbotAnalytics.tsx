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
import { KpiTile } from "@/components/shared/KpiTile";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { StatusPill } from "@/components/shared/StatusPill";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CHAT_OUTCOME_LABELS,
  CHAT_OUTCOME_TONE,
  CHAT_OUTCOMES,
  type ChatOutcome,
} from "@/features/chatbot/constants";
import { formatDateTime } from "@/lib/time";
import type { ChatbotAnalyticsData, ChatbotLogItem } from "../chatbot-queries";
import {
  ADMIN_TIME_ZONE,
  CHATBOT_OUTCOME_FILTERS,
  chatbotHref,
  memberHref,
  type AdminRange,
  type ChatbotOutcomeFilter,
} from "../constants";
import { FilterPills } from "./FilterPills";
import { Panel, StatTile } from "./OverviewCards";
import { TrendChart } from "./TrendChart";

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
      <KpiTile
        icon={BotIcon}
        label="Today's global cap"
        value={
          <>
            {fmt(todayGlobalUsed)}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              / {fmt(todayGlobalLimit)}
            </span>
          </>
        }
        hint={`${pct}% of daily Redis cap · Resets Manila midnight`}
      />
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
    <FilterPills
      ariaLabel="Chatbot outcome filter"
      items={CHATBOT_OUTCOME_FILTERS.map(({ value, label }) => ({
        key: value,
        label,
        href: chatbotHref(range, value),
        current: value === active,
      }))}
    />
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
                    <StatusPill tone={CHAT_OUTCOME_TONE[item.outcome]}>
                      {CHAT_OUTCOME_LABELS[item.outcome]}
                    </StatusPill>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(askedAt, ADMIN_TIME_ZONE)}
                    </span>
                  </div>
                  <p className="text-sm wrap-break-word text-foreground">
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
