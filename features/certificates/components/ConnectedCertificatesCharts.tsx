"use client";

import type { CertificatesDashboardStats } from "../lib/dashboard";
import { useCertificateFilters } from "../use-certificate-filters";
import { CertificatesIssuerChart } from "./CertificatesIssuerChart";
import { CertificatesYearChart } from "./CertificatesYearChart";

function scrollToCertificatesList() {
  const target = document.getElementById("certificates-list");
  if (!target) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({
    behavior: reduced ? "auto" : "smooth",
    block: "start",
  });
}

/**
 * Connects the year and issuer charts to URL filters and smooth scrolling;
 * rendered inside <Suspense> so /certificates keeps its static shell.
 */
export function ConnectedCertificatesCharts({
  stats,
}: {
  stats: CertificatesDashboardStats;
}) {
  const { search, year, setSearch, setYear } = useCertificateFilters();

  const handleSelectYear = (next: number) => {
    setYear(year === next ? null : next);
    scrollToCertificatesList();
  };

  const handleSelectIssuer = (issuer: string) => {
    const same = search.trim().toLowerCase() === issuer.toLowerCase();
    setSearch(same ? "" : issuer);
    scrollToCertificatesList();
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <CertificatesYearChart
        buckets={stats.byYear}
        total={stats.kpis.total}
        activeYear={year}
        onSelectYear={handleSelectYear}
      />
      <CertificatesIssuerChart
        issuers={stats.byIssuer}
        activeQuery={search}
        onSelectIssuer={handleSelectIssuer}
      />
    </div>
  );
}
