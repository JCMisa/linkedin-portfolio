import { Suspense } from "react";
import type { Metadata } from "next";
import { ExperienceDashboard } from "@/features/profile/components/experience/ExperienceDashboard";
import ExperienceList from "@/features/profile/components/experience/ExperienceList";
import { ExperienceListSkeleton } from "@/features/profile/components/experience/ExperienceListSkeleton";
import { getExperienceDashboardData } from "@/features/profile/queries";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Experience",
  description:
    "Career timeline of John Carlo Misa: freelance full-stack and AI development, virtual assistance, education and key milestones along the way.",
  path: "/experiences",
  keywords: [
    "John Carlo Misa experience",
    "full-stack developer career",
    "freelance developer",
    "virtual assistant",
    "Laguna State Polytechnic University",
  ],
});

const ExperiencesPage = async () => {
  const { experiences, skillsCatalog, dashboard } =
    await getExperienceDashboardData();

  return (
    <main id="main-content" className="relative px-6 py-18 md:px-10 lg:px-16">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Experience
          </h1>
          <p className="text-sm text-muted-foreground">
            Career timeline, merged tenure, and skills applied across roles.
          </p>
        </header>

        <ExperienceDashboard data={dashboard} />

        <Suspense fallback={<ExperienceListSkeleton />}>
          <ExperienceList
            initialExperiences={experiences}
            initialEntries={dashboard.entries}
            skillsCatalog={skillsCatalog}
          />
        </Suspense>
      </div>
    </main>
  );
};

export default ExperiencesPage;
