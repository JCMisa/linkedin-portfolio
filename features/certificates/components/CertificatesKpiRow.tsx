import {
  AwardIcon,
  Building2Icon,
  CalendarCheck2Icon,
  TrophyIcon,
} from "lucide-react";
import { fmt } from "@/components/shared/BarList";
import { KpiTile } from "@/components/shared/KpiTile";
import { plural } from "@/lib/utils";
import type { CertificatesDashboardStats } from "../lib/dashboard";

/**
 * Top 4-tile KPI strip for the /certificates dashboard: total certificates,
 * distinct issuers, latest year, and top issuer.
 */
export function CertificatesKpiRow({
  kpis,
}: {
  kpis: CertificatesDashboardStats["kpis"];
}) {
  const latestYearHint =
    kpis.latestYear !== null
      ? `${fmt(kpis.latestYearCount)} earned in ${kpis.latestYear}`
      : "No dated certificates yet";

  const topIssuerHint = kpis.topIssuer
    ? plural(kpis.topIssuer.count, "certificate")
    : "No named issuers yet";

  return (
    <section aria-label="Certificates summary">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile
          icon={AwardIcon}
          label="Certificates"
          value={fmt(kpis.total)}
          hint="Earned credentials"
        />
        <KpiTile
          icon={Building2Icon}
          label="Issuers"
          value={fmt(kpis.issuers)}
          hint="Named organizations"
        />
        <KpiTile
          icon={CalendarCheck2Icon}
          label="Latest year"
          value={kpis.latestYear !== null ? String(kpis.latestYear) : "—"}
          hint={latestYearHint}
        />
        <KpiTile
          icon={TrophyIcon}
          label="Top issuer"
          value={kpis.topIssuer ? kpis.topIssuer.name : "—"}
          hint={topIssuerHint}
          translateValue={!kpis.topIssuer}
        />
      </div>
    </section>
  );
}
