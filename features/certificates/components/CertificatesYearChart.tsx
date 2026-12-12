"use client";

import { useId } from "react";
import dynamic from "next/dynamic";
import { BarChart3Icon } from "lucide-react";
import { fmt } from "@/components/shared/BarList";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import type { CertificateYearBucket } from "../lib/dashboard";

const YearBarChart = dynamic(() => import("./CertificatesYearChartCanvas"), {
  ssr: false,
  loading: () => <Skeleton className="h-[250px] w-full rounded-md" />,
});

/**
 * Certificates earned per year using lazy-loaded shadcn BarChart.
 * Supports optional click-to-filter by year.
 */
export function CertificatesYearChart({
  buckets,
  total,
  activeYear,
  onSelectYear,
}: {
  buckets: CertificateYearBucket[];
  total: number;
  activeYear?: number | null;
  onSelectYear?: (year: number) => void;
}) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col rounded-lg bg-card p-4 sm:p-6"
    >
      <div className="mb-4">
        <h2 id={headingId} className="text-base font-semibold">
          Certificates by year
        </h2>
        <p className="text-sm text-muted-foreground">
          {total > 0
            ? `${fmt(total)} ${total === 1 ? "certificate" : "certificates"} across earned years`
            : "Credentials earned per year"}
        </p>
      </div>

      {buckets.length === 0 ? (
        <EmptyState
          size="compact"
          icon={BarChart3Icon}
          title="No dated certificates yet"
          description="Certificates with acquired dates will appear here."
        />
      ) : (
        <>
          <YearBarChart
            buckets={buckets}
            activeYear={activeYear}
            onSelectYear={onSelectYear}
          />
          <div className="sr-only">
            <table className="w-px whitespace-normal">
              <caption>Certificates by year</caption>
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">Certificates</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map((bucket) => (
                  <tr key={bucket.year}>
                    <td>{bucket.year}</td>
                    <td>{bucket.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
