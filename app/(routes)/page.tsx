import { JsonLd } from "@/components/shared/JsonLd";
import { personJsonLd, websiteJsonLd } from "@/lib/seo";
import type { Metadata } from "next";
import ProfileSection from "@/features/profile/components/ProfileSection";
import ProfessionalActivities from "@/features/profile/components/experience/ProfessionalActivities";
import ProjectsFeed from "@/features/projects/components/ProjectsFeed";
import CertificatesPreview from "@/features/certificates/components/CertificatesPreview";
import Footer from "@/components/layout/Footer";
import {
  getProjectsPage,
  getPublicProjectsFirstPage,
} from "@/features/projects/queries";
import { MarketNewsWidget } from "@/components/shared/MarketNewsWidget";
import { getPersonalInfo } from "@/features/profile/queries";
import { PersonalInfoType } from "@/db/schema";

import { getSessionUser, toViewer } from "@/lib/auth";
import { Suspense } from "react";
import ProjectCardSkeleton from "@/features/projects/components/ProjectCardSkeleton";

// Title, description and share image come from the root layout defaults
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const personalInfo = await getPersonalInfo();

  return (
    <main
      id="main-content"
      className="relative px-6 py-14 md:px-10 lg:px-6 lg:py-18 xl:px-16"
    >
      <JsonLd data={websiteJsonLd()} />
      <JsonLd data={personJsonLd()} />
      <h1 className="sr-only">
        JCM Portfolio — John Carlo Misa, Full-stack Developer
      </h1>
      <div className="relative mx-auto max-w-7xl">
        <aside
          aria-label="Profile summary"
          className="fixed hidden w-60 rounded-lg lg:block"
        >
          <ProfileSection personalInfo={personalInfo as PersonalInfoType} />
        </aside>

        <div className="flex flex-col gap-6 py-5 lg:flex-row lg:gap-4 lg:py-0 lg:pl-64 xl:gap-6 xl:pl-66.25">
          <div className="w-full min-w-0 rounded-lg lg:max-w-160">
            <Suspense fallback={<FeedSkeleton />}>
              <HomeFeed personalInfo={personalInfo as PersonalInfoType} />
            </Suspense>
          </div>

          {/* Desktop only: on phones the feed stands alone (like LinkedIn),
              these pages are in the navbar and Privacy is in the ☰ menu */}
          <aside
            aria-label="Activity and certificates"
            className="hidden w-full shrink-0 flex-col gap-2 rounded-lg lg:flex lg:w-70 xl:w-80"
          >
            <ProfessionalActivities
              personalInfo={personalInfo as PersonalInfoType}
            />
            <MarketNewsWidget />
            <div className="sticky top-18.25">
              <CertificatesPreview />
              <div className="mt-4">
                <Footer />
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

/**
 * The first feed page includes "liked by me", so it reads the session and
 * streams in at request time; the rest of the page is in the static shell.
 */
async function HomeFeed({ personalInfo }: { personalInfo: PersonalInfoType }) {
  const viewer = await getSessionUser();
  const initialPage = viewer
    ? await getProjectsPage({ limit: 5 }, toViewer(viewer))
    : await getPublicProjectsFirstPage(5);
  return <ProjectsFeed initialPage={initialPage} personalInfo={personalInfo} />;
}

function FeedSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <ProjectCardSkeleton />
      <ProjectCardSkeleton />
    </div>
  );
}
