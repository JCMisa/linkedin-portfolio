"use client";

import { useId } from "react";
import dynamic from "next/dynamic";
import { BarChart3Icon } from "lucide-react";
import { fmt } from "@/components/shared/BarList";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import type { TimelineBucket, TimelineGranularity } from "../lib/dashboard";

const TimelineBarChart = dynamic(
  () => import("./ProjectsTimelineChartCanvas"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-65 w-full rounded-md" />,
  },
);

const GRANULARITY_LABEL: Record<TimelineGranularity, string> = {
  month: "month",
  quarter: "quarter",
  year: "year",
};

function barLabel(count: number) {
  return `${fmt(count)} ${count === 1 ? "project" : "projects"}`;
}

/**
 * Projects shipped over time using shadcn Charts (BarChart), lazy-loaded so
 * Recharts stays out of the initial page payload while headings and sr-only
 * tables prerender in the static shell.
 */
export function ProjectsTimelineChart({
  buckets,
  granularity,
  totalProjects,
}: {
  buckets: TimelineBucket[];
  granularity: TimelineGranularity;
  totalProjects: number;
}) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col rounded-lg bg-card p-4 sm:p-6"
    >
      <div className="mb-4">
        <h2 id={headingId} className="text-base font-semibold">
          Projects over time
        </h2>
        <p className="text-sm text-muted-foreground">
          {totalProjects > 0
            ? `${barLabel(totalProjects)} grouped by ${GRANULARITY_LABEL[granularity]}`
            : "Timeline by release period"}
        </p>
      </div>

      {buckets.length === 0 ? (
        <EmptyState
          size="compact"
          icon={BarChart3Icon}
          title="No timeline data yet"
          description="Projects will appear here once published."
        />
      ) : (
        <>
          <TimelineBarChart buckets={buckets} />
          <div className="sr-only">
            <table>
              <caption>
                Projects shipped per {GRANULARITY_LABEL[granularity]}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Period</th>
                  <th scope="col">Projects</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map((bucket) => (
                  <tr key={bucket.key}>
                    <td>{bucket.label}</td>
                    <td>{bucket.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
