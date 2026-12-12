"use client";

import { useId } from "react";
import dynamic from "next/dynamic";
import { CalendarRangeIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import type { ExperienceTimelineBar } from "../../lib/experience-dashboard";

const TimelineRangeChart = dynamic(
  () => import("./ExperienceTimelineChartCanvas"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-60 w-full rounded-md" />,
  },
);

const MAX_ROWS = 7;

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatRange(item: ExperienceTimelineBar) {
  const from = SHORT_DATE.format(new Date(item.startMs));
  const to = item.isCurrent
    ? "Present"
    : SHORT_DATE.format(new Date(item.endMs));
  return `${from} – ${to}`;
}

/**
 * Career timeline using shadcn horizontal range BarChart, lazy-loaded so
 * Recharts stays out of the initial page payload while headings and sr-only
 * tables prerender in the static shell.
 */
export function ExperienceTimelineChart({
  items,
  minMs,
  maxMs,
  onSelectRole,
}: {
  items: ExperienceTimelineBar[];
  minMs: number;
  maxMs: number;
  onSelectRole?: (id: string) => void;
}) {
  const headingId = useId();
  const visible = items.slice(0, MAX_ROWS);

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col rounded-lg bg-card p-4 sm:p-6"
    >
      <div className="mb-4">
        <h2 id={headingId} className="text-base font-semibold">
          Career timeline
        </h2>
        <p className="text-sm text-muted-foreground">
          {visible.length > 0
            ? `Tenure spans across ${visible.length} ${visible.length === 1 ? "role" : "roles"}`
            : "Role spans over time"}
        </p>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          size="compact"
          icon={CalendarRangeIcon}
          title="No dated roles yet"
          description="Roles with start dates will appear on the timeline."
        />
      ) : (
        <>
          <TimelineRangeChart
            items={visible}
            minMs={minMs}
            maxMs={maxMs}
            onSelectRole={onSelectRole}
          />
          <div className="sr-only">
            <table className="w-px whitespace-normal">
              <caption>Career timeline</caption>
              <thead>
                <tr>
                  <th scope="col">Role</th>
                  <th scope="col">Period</th>
                  <th scope="col">Duration</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.title}
                      {item.company ? ` (${item.company})` : ""}
                    </td>
                    <td>{formatRange(item)}</td>
                    <td>{item.durationLabel}</td>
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
