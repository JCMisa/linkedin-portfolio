import {
  CpuIcon,
  FolderKanbanIcon,
  MessageCircleIcon,
  SendIcon,
  ThumbsUpIcon,
} from "lucide-react";
import { fmt } from "@/components/shared/BarList";
import { KpiTile } from "@/components/shared/KpiTile";
import { plural } from "@/lib/utils";
import type { ProjectsDashboardStats } from "../lib/dashboard";

/**
 * Top KPI strip for the /projects dashboard: portfolio totals and most-used
 * technology. Uses semantic tokens and spans cleanly across 2/3/5 columns.
 */
export function ProjectsKpiRow({
  kpis,
}: {
  kpis: ProjectsDashboardStats["kpis"];
}) {
  const topTech = kpis.topTech;
  const topTechHint = topTech
    ? plural(topTech.count, "project")
    : "No stack tagged yet";

  return (
    <section aria-label="Portfolio summary">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <KpiTile
          icon={FolderKanbanIcon}
          label="Projects"
          value={fmt(kpis.projects)}
          hint="Published in portfolio"
        />
        <KpiTile
          icon={ThumbsUpIcon}
          label="Reactions"
          value={fmt(kpis.reactions)}
          hint="Across all projects"
        />
        <KpiTile
          icon={MessageCircleIcon}
          label="Comments"
          value={fmt(kpis.comments)}
          hint="Public discussions"
        />
        <KpiTile
          icon={SendIcon}
          label="Shares"
          value={fmt(kpis.shares)}
          hint="Link & social shares"
        />
        <KpiTile
          icon={CpuIcon}
          label="Top tech"
          value={topTech ? topTech.name : "—"}
          hint={topTechHint}
          translateValue={!topTech}
          className="col-span-2 sm:col-span-1"
        />
      </div>
    </section>
  );
}
