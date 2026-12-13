import { Suspense } from "react";
import type { Metadata } from "next";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectFormDialog } from "@/features/projects/components/admin-dialogs";
import { ProjectsDashboard } from "@/features/projects/components/ProjectsDashboard";
import ProjectsGridSkeleton from "@/features/projects/components/ProjectsGridSkeleton";
import ProjectsList from "@/features/projects/components/ProjectsList";
import {
  getFirstProjectsGridPage,
  getProjectsDashboardStats,
} from "@/features/projects/queries";
import { AdminOnly } from "@/features/users/components/AdminOnly";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Projects",
  description:
    "Projects by John Carlo Misa: an AI-powered LMS, a real-time code editor, a health assistant and more, built with Next.js, TypeScript, .NET, AWS and Gemini.",
  path: "/projects",
  keywords: [
    "JCM",
    "JCM Portfolio",
    "JCMisa",
    "John Carlo Misa projects",
    "Next.js projects",
    "AI web apps",
    "full-stack portfolio",
    "React Native apps",
    "open source",
  ],
});

const ProjectsPage = async () => {
  const [stats, firstPage] = await Promise.all([
    getProjectsDashboardStats(),
    getFirstProjectsGridPage(6),
  ]);

  return (
    <main id="main-content" className="relative px-6 py-18 md:px-10 lg:px-16">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Projects
            </h1>
            <p className="text-sm text-muted-foreground">
              Portfolio overview, tech stack breakdown, and shipped work.
            </p>
          </div>

          <AdminOnly>
            <ProjectFormDialog
              trigger={
                <Button size="sm">
                  <PlusIcon className="size-4" aria-hidden />
                  Add project
                </Button>
              }
            />
          </AdminOnly>
        </header>

        <ProjectsDashboard stats={stats} />

        {/* filters live in the URL, so the list renders in the browser and
            loads its projects in batches as the page scrolls */}
        <Suspense fallback={<ProjectsGridSkeleton />}>
          <ProjectsList firstPage={firstPage} />
        </Suspense>
      </div>
    </main>
  );
};

export default ProjectsPage;
