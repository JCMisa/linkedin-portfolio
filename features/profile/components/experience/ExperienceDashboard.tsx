import { Suspense } from "react";
import type { ExperienceDashboardData } from "../../lib/experience-dashboard";
import { ExperienceBreakdown } from "./ExperienceBreakdown";
import { ConnectedExperienceCharts } from "./ExperienceDashboardCharts";
import { ExperienceKpiRow } from "./ExperienceKpiRow";
import { ExperienceTimelineChart } from "./ExperienceTimelineChart";

/**
 * Top /experiences dashboard section: 4 KPI tiles above the career timeline
 * and skills/tenure breakdown panels.
 */
export function ExperienceDashboard({
  data,
}: {
  data: ExperienceDashboardData;
}) {
  return (
    <div className="flex flex-col gap-4">
      <ExperienceKpiRow kpis={data.kpis} />
      <Suspense
        fallback={
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ExperienceTimelineChart
              items={data.timeline.items}
              minMs={data.timeline.minMs}
              maxMs={data.timeline.maxMs}
            />
            <ExperienceBreakdown
              topSkills={data.topSkills}
              roleDurations={data.roleDurations}
            />
          </div>
        }
      >
        <ConnectedExperienceCharts data={data} />
      </Suspense>
    </div>
  );
}
