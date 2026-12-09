import {
  AwardIcon,
  Building2Icon,
  CalendarCheck2Icon,
  TrophyIcon,
  type LucideIcon,
} from "lucide-react";
import { fmt } from "@/components/shared/BarList";
import type { CertificatesDashboardStats } from "../lib/dashboard";

type KpiTileProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
  translateValue?: boolean;
};

function KpiTile({
  icon: Icon,
  label,
  value,
  hint,
  translateValue = true,
}: KpiTileProps) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-lg bg-card p-4">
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
    ? `${fmt(kpis.topIssuer.count)} ${kpis.topIssuer.count === 1 ? "certificate" : "certificates"}`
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
