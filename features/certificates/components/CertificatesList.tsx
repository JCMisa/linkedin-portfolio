"use client";

import { AwardIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListEnd } from "@/components/shared/ListEnd";
import { useCertificatesList, type CertificatesPage } from "../hooks";
import CertificateCard from "./CertificateCard";

/**
 * Certificate grid (2 columns when there's room). The first batch is in the
 * static page; the rest load as the page scrolls.
 */
const CertificatesList = ({ firstPage }: { firstPage: CertificatesPage }) => {
  const { certificates, list, batches } = useCertificatesList(firstPage);

  if (certificates.length === 0) {
    // Data comes from the server, so an empty page really means "none yet"
    return (
      <EmptyState
        icon={AwardIcon}
        title="No certificates yet"
        description="Certifications will appear here as they're earned."
        className="h-fit w-full rounded-lg bg-card"
      />
    );
  }

  return (
    <div className="@container w-full min-w-0">
      <div className="grid gap-4 @3xl:grid-cols-2">
        {certificates.map((cert) => (
          <CertificateCard key={cert.id} cert={cert} />
        ))}
      </div>
      <ListEnd
        query={list}
        itemCount={certificates.length}
        noun="certificates"
        showEnd={batches > 1}
      />
    </div>
  );
};

export default CertificatesList;
