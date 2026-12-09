import { Suspense } from "react";
import type { CertificatesDashboardStats } from "../lib/dashboard";
import { CertificatesIssuerChart } from "./CertificatesIssuerChart";
import { CertificatesKpiRow } from "./CertificatesKpiRow";
import { CertificatesYearChart } from "./CertificatesYearChart";
import { ConnectedCertificatesCharts } from "./ConnectedCertificatesCharts";

/**
 * Top /certificates dashboard section: 4 KPI tiles above the year and issuer
 * charts.
 */
export function CertificatesDashboard({
  stats,
}: {
  stats: CertificatesDashboardStats;
}) {
  return (
    <div className="flex flex-col gap-4">
      <CertificatesKpiRow kpis={stats.kpis} />
      <Suspense
        fallback={
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <CertificatesYearChart
              buckets={stats.byYear}
              total={stats.kpis.total}
            />
            <CertificatesIssuerChart issuers={stats.byIssuer} />
          </div>
        }
      >
        <ConnectedCertificatesCharts stats={stats} />
      </Suspense>
    </div>
  );
}
