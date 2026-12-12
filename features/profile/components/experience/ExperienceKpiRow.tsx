import {
  BriefcaseBusinessIcon,
  Building2Icon,
  ClockIcon,
  CpuIcon,
} from "lucide-react";
import { fmt } from "@/components/shared/BarList";
import { KpiTile } from "@/components/shared/KpiTile";
import { plural } from "@/lib/utils";
import type { ExperienceDashboardData } from "../../lib/experience-dashboard";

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
      ? `${plural(kpis.totalMonths, "month")} merged`
      : "No dated roles yet";

  const rolesHint =
    kpis.activeRoles > 0
      ? plural(kpis.activeRoles, "current role")
      : "Career roles & milestones";

  const companiesHint =
    kpis.companies > 0 ? "Organizations & clients" : "Add companies in editor";

  const skillsHint = kpis.topSkill ? (
    <>
      Top:{" "}
      <span translate="no" className="font-medium text-foreground">
        {kpis.topSkill.name}
      </span>
    </>
  ) : (
    "Tag skills per role"
  );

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
          hint={skillsHint}
        />
      </div>
    </section>
  );
}
