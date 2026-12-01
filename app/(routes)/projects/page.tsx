import { pageMetadata } from "@/lib/seo";
import CertificatesPreview from "@/features/certificates/components/CertificatesPreview";
import ProfileCard from "@/features/profile/components/ProfileCard";
import Footer from "@/components/layout/Footer";
import ProjectsList from "@/features/projects/components/ProjectsList";
import type { Metadata } from "next";
import { getPersonalInfo } from "@/features/profile/queries";
import { PersonalInfoType } from "@/db/schema";
import { Suspense } from "react";
import ProjectsGridSkeleton from "@/features/projects/components/ProjectsGridSkeleton";

export const metadata: Metadata = pageMetadata({
  title: "Projects",
  description:
    "Projects by John Carlo Misa: an AI-powered LMS, a real-time code editor, a health assistant and more, built with Next.js, TypeScript, .NET, AWS and Gemini.",
  path: "/projects",
  keywords: [
    "John Carlo Misa projects",
    "Next.js projects",
    "AI web apps",
    "full-stack portfolio",
    "React Native apps",
    "open source",
  ],
});

const ProjectsPage = async () => {
  const personalInfo = await getPersonalInfo();

  return (
    <main id="main-content" className="relative px-6 py-18 md:px-10 lg:px-16">
      <h1 className="sr-only">Projects</h1>
      <div className="relative mx-auto flex max-w-7xl flex-col gap-6 lg:flex-row">
        {/* filters live in the URL, so the list renders in the browser and
            loads its projects in batches as the page scrolls */}
        <Suspense fallback={<ProjectsGridSkeleton />}>
          <ProjectsList personalInfo={personalInfo as PersonalInfoType} />
        </Suspense>

        {/* profile, latest certificates and footer. Desktop only: on phones
            the list stands alone (like LinkedIn); see the ☰ menu */}
        <aside
          aria-label="Sidebar"
          className="hidden w-full flex-col gap-2 rounded-lg lg:flex lg:w-[320px]"
        >
          <ProfileCard personalInfo={personalInfo as PersonalInfoType} />

          <div className="sticky top-18.25">
            <CertificatesPreview />
            <div className="mt-4">
              <Footer />
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
};

export default ProjectsPage;
