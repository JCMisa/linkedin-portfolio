import { Suspense } from "react";
import type { Metadata } from "next";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CertificateFormDialog } from "@/features/certificates/components/admin-dialogs";
import { CertificatesGridSkeleton } from "@/features/certificates/components/CertificateCardSkeleton";
import { CertificatesDashboard } from "@/features/certificates/components/CertificatesDashboard";
import CertificatesList from "@/features/certificates/components/CertificatesList";
import {
  getCertificatesDashboardStats,
  getFirstCertificatesPage,
} from "@/features/certificates/queries";
import { AdminOnly } from "@/features/users/components/AdminOnly";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Certificates",
  description:
    "Certifications earned by John Carlo Misa, including AWS, Google Gemini API, Cisco Networking and React, with issue dates and verification links.",
  path: "/certificates",
  keywords: [
    "John Carlo Misa certificates",
    "AWS certification",
    "Google Gemini API badge",
    "Cisco Networking Academy",
    "React certificate",
  ],
});

const CertificatesPage = async () => {
  const [firstPage, stats] = await Promise.all([
    getFirstCertificatesPage(),
    getCertificatesDashboardStats(),
  ]);

  return (
    <main id="main-content" className="relative px-6 py-18 md:px-10 lg:px-16">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Certificates
            </h1>
            <p className="text-sm text-muted-foreground">
              Verified credentials, issuing organizations, and learning
              milestones.
            </p>
          </div>

          <AdminOnly>
            <CertificateFormDialog
              trigger={
                <Button size="sm">
                  <PlusIcon className="size-4" aria-hidden />
                  Add certificate
                </Button>
              }
            />
          </AdminOnly>
        </header>

        <CertificatesDashboard stats={stats} />

        <Suspense fallback={<CertificatesGridSkeleton />}>
          <CertificatesList
            firstPage={firstPage}
            availableYears={stats.availableYears}
          />
        </Suspense>
      </div>
    </main>
  );
};

export default CertificatesPage;
