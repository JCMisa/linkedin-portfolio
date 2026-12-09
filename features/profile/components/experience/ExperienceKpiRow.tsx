import {
  BriefcaseBusinessIcon,
  Building2Icon,
  ClockIcon,
  CpuIcon,
  type LucideIcon,
} from "lucide-react";
import { fmt } from "@/components/shared/BarList";
import type { ExperienceDashboardData } from "../../lib/experience-dashboard";

type KpiTileProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
  hintNoTranslate?: string;
};

function KpiTile({
  icon: Icon,
  label,
  value,
  hint,
  hintNoTranslate,
}: KpiTileProps) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-lg bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm text-muted-foreground">{label}</p>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <p title={value} className="truncate text-2xl font-semibold tabular-nums">
        {value}
      </p>
      <p className="truncate text-xs text-muted-foreground">
        {hint}
        {hintNoTranslate && (
          <span translate="no" className="font-medium text-foreground">
            {" "}
            {hintNoTranslate}
          </span>
        )}
      </p>
    </div>
  );
}

/**
 * Top 4-tile KPI strip for the /experiences dashboard: merged tenure, roles,
 * unique organizations, and skills used.
 */
export function ExperienceKpiRow({
  kpis,
}: {
  kpis: ExperienceDashboardData["kpis"];
}) {
  const durationHint =
    kpis.totalMonths > 0
      ? `${fmt(kpis.totalMonths)} ${kpis.totalMonths === 1 ? "month" : "months"} merged`
      : "No dated roles yet";

  const rolesHint =
    kpis.activeRoles > 0
      ? `${fmt(kpis.activeRoles)} ${kpis.activeRoles === 1 ? "current role" : "current roles"}`
      : "Career roles & milestones";

  const companiesHint =
    kpis.companies > 0 ? "Organizations & clients" : "Add companies in editor";

  return (
    <section aria-label="Experience summary">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile
          icon={ClockIcon}
          label="Experience"
          value={kpis.experienceLabel}
          hint={durationHint}
        />
        <KpiTile
          icon={BriefcaseBusinessIcon}
          label="Roles"
          value={fmt(kpis.roles)}
          hint={rolesHint}
        />
        <KpiTile
          icon={Building2Icon}
          label="Companies"
          value={fmt(kpis.companies)}
          hint={companiesHint}
        />
        <KpiTile
          icon={CpuIcon}
          label="Skills used"
          value={fmt(kpis.skillsUsed)}
          hint={kpis.topSkill ? "Top:" : "Tag skills per role"}
          hintNoTranslate={kpis.topSkill?.name}
        />
      </div>
    </section>
  );
}
