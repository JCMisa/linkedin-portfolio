import type { ExperienceDashboardData } from "../../lib/experience-dashboard";
import {
  ExperienceBreakdown,
  type ExperienceBreakdownFilterProps,
} from "./ExperienceBreakdown";
import { ExperienceKpiRow } from "./ExperienceKpiRow";
import { ExperienceTimelineChart } from "./ExperienceTimelineChart";

/**
 * Top /experiences dashboard section: 4 KPI tiles above the career timeline
 * and skills/tenure breakdown panels.
 */
export function ExperienceDashboard({
  data,
  onSelectRole,
  breakdownFilters,
}: {
  data: ExperienceDashboardData;
  onSelectRole?: (id: string) => void;
  breakdownFilters?: ExperienceBreakdownFilterProps;
}) {
  return (
    <div className="flex flex-col gap-4">
      <ExperienceKpiRow kpis={data.kpis} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ExperienceTimelineChart
          items={data.timeline.items}
          minMs={data.timeline.minMs}
          maxMs={data.timeline.maxMs}
          onSelectRole={onSelectRole}
        />
        <ExperienceBreakdown
          topSkills={data.topSkills}
          roleDurations={data.roleDurations}
          onSelectRole={onSelectRole}
          {...breakdownFilters}
        />
      </div>
    </div>
  );
}
