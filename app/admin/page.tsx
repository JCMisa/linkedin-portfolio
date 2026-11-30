import type { Metadata } from "next";
import { assertOwner } from "@/features/admin/guard";
import { getAdminOverview } from "@/features/admin/queries";
import { METRICS, parseAdminRange } from "@/features/admin/constants";
import {
  FeedbackSummary,
  MessagesBreakdown,
  NeedsAttention,
  RangeTabs,
  RecentActivity,
  ResumePerformance,
  STAT_ICONS,
  StatTile,
  TopProjects,
} from "@/features/admin/components/OverviewCards";
import { TrendChart } from "@/features/admin/components/TrendChart";

export const metadata: Metadata = {
  title: "Admin overview",
  robots: { index: false, follow: false },
};

export default async function AdminOverviewPage({
  searchParams,
}: PageProps<"/admin">) {
  // Its own check: the layout's runs in parallel and can't protect this data
  await assertOwner();
  const range = parseAdminRange((await searchParams).range);
  const data = await getAdminOverview(range);

  const currentTotals = Object.fromEntries(
    METRICS.map((m) => [m.key, data.totals[m.key].current]),
  ) as Record<(typeof METRICS)[number]["key"], number>;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Overview</h1>
          <p className="text-sm text-muted-foreground">
            How your portfolio is doing, last {range} days (Philippine time).
          </p>
        </div>
        <RangeTabs range={range} />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {METRICS.map((m) => (
          <StatTile
            key={m.key}
            icon={STAT_ICONS[m.key]}
            label={m.label}
            count={data.totals[m.key]}
            range={range}
          />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3 [&>*]:min-w-0">
        <div className="min-w-0 xl:col-span-2">
          <TrendChart
            key={range}
            days={data.days}
            daily={data.daily}
            totals={currentTotals}
          />
        </div>
        <NeedsAttention data={data} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2 [&>*]:min-w-0">
        <ResumePerformance data={data} />
        <MessagesBreakdown data={data} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3 [&>*]:min-w-0">
        <TopProjects data={data} />
        <FeedbackSummary data={data} />
        <RecentActivity data={data} />
      </div>
    </>
  );
}
