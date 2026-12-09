"use client";

import { useId } from "react";
import dynamic from "next/dynamic";
import { Building2Icon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import type { CertificateIssuerItem } from "../lib/dashboard";
import type { IssuerChartDatum } from "./CertificatesIssuerChartCanvas";

const IssuerBarChart = dynamic(
  () => import("./CertificatesIssuerChartCanvas"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[250px] w-full rounded-md" />,
  },
);

/**
 * Certificates by issuing organization using lazy-loaded horizontal shadcn
 * BarChart, supporting click-to-filter for named issuers.
 */
export function CertificatesIssuerChart({
  issuers,
  activeQuery,
  onSelectIssuer,
}: {
  issuers: CertificateIssuerItem[];
  activeQuery?: string;
  onSelectIssuer?: (issuer: string) => void;
}) {
  const headingId = useId();
  const normalizedQuery = activeQuery?.trim().toLowerCase() ?? "";

  const data: IssuerChartDatum[] = issuers.map((item) => ({
    name: item.name,
    count: item.count,
    clickable: item.name !== "Other",
    active:
      item.name !== "Other" && normalizedQuery === item.name.toLowerCase(),
  }));

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col rounded-lg bg-card p-4 sm:p-6"
    >
      <div className="mb-4">
        <h2 id={headingId} className="text-base font-semibold">
          Certificates by issuer
        </h2>
        <p className="text-sm text-muted-foreground">
          Credentials grouped by issuing organization
        </p>
      </div>

      {data.length === 0 ? (
        <EmptyState
          size="compact"
          icon={Building2Icon}
          title="No certificates yet"
          description="Issuing organizations will appear here."
        />
      ) : (
        <>
          <IssuerBarChart data={data} onSelectIssuer={onSelectIssuer} />
          <ul className="sr-only">
            {data.map((item) => (
              <li key={item.name}>
                {onSelectIssuer && item.clickable ? (
                  <button
                    type="button"
                    className="sr-only"
                    aria-pressed={item.active}
                    onClick={() => onSelectIssuer(item.name)}
                  >
                    Filter by {item.name} ({item.count}{" "}
                    {item.count === 1 ? "certificate" : "certificates"})
                  </button>
                ) : (
                  <span>
                    {item.name}: {item.count}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
