import {
  CpuIcon,
  FolderKanbanIcon,
  MessageCircleIcon,
  SendIcon,
  ThumbsUpIcon,
  type LucideIcon,
} from "lucide-react";
import { fmt } from "@/components/shared/BarList";
import { cn } from "@/lib/utils";
import type { ProjectsDashboardStats } from "../lib/dashboard";

type KpiTileProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
  translateValue?: boolean;
  className?: string;
};

function KpiTile({
  icon: Icon,
  label,
  value,
  hint,
  translateValue = true,
  className,
}: KpiTileProps) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-lg bg-card p-4",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm text-muted-foreground">{label}</p>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <p
        translate={translateValue ? undefined : "no"}
        title={value}
        className="truncate text-2xl font-semibold tabular-nums"
      >
        {value}
      </p>
      <p className="truncate text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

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
    ? `${fmt(topTech.count)} ${topTech.count === 1 ? "project" : "projects"}`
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
