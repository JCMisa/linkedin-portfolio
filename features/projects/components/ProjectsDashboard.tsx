import { Suspense } from "react";
import type { ProjectsDashboardStats } from "../lib/dashboard";
import {
  ConnectedProjectsBreakdown,
  ProjectsBreakdown,
} from "./ProjectsBreakdown";
import { ProjectsKpiRow } from "./ProjectsKpiRow";
import { ProjectsTimelineChart } from "./ProjectsTimelineChart";

/**
 * Portfolio-wide /projects dashboard header section: KPI strip above the
 * timeline and category/stack breakdown charts.
 */
export function ProjectsDashboard({
  stats,
}: {
  stats: ProjectsDashboardStats;
}) {
  return (
    <div className="flex flex-col gap-4">
      <ProjectsKpiRow kpis={stats.kpis} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ProjectsTimelineChart
          buckets={stats.timeline.buckets}
          granularity={stats.timeline.granularity}
          totalProjects={stats.kpis.projects}
        />
        <Suspense
          fallback={
            <ProjectsBreakdown
              categories={stats.categories}
              topTechnologies={stats.topTechnologies}
            />
          }
        >
          <ConnectedProjectsBreakdown
            categories={stats.categories}
            topTechnologies={stats.topTechnologies}
          />
        </Suspense>
      </div>
    </div>
  );
}
