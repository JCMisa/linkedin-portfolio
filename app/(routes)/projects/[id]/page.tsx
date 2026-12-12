import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  pageMetadata,
  projectPostJsonLd,
  siteConfig,
  toMetaDescription,
} from "@/lib/seo";
import { JsonLd } from "@/components/shared/JsonLd";
import { richTextToPlainText } from "@/lib/rich-text";
import { z } from "zod";
import { ProjectDiscussion } from "@/features/projects/components/ProjectDiscussion";
import { getPersonalInfo } from "@/features/profile/queries";
import {
  getMoreProjects,
  getProjectById,
  getProjectComments,
  getProjectLikesPreview,
  getProjectSitemapEntries,
  getPublicPostStats,
  getPublicProjectEngagement,
} from "@/features/projects/queries";
import { ProjectEngagementBar } from "@/features/projects/components/ProjectEngagementBar";
import { EngagementCard } from "@/features/projects/components/EngagementCard";
import { PostAuthor } from "@/features/projects/components/PostAuthor";
import { PostCaption } from "@/features/projects/components/PostCaption";
import { PostMedia } from "@/features/projects/components/PostMedia";
import { PostMenu } from "@/features/projects/components/PostMenu";
import {
  DeleteProject,
  ProjectFormDialog,
} from "@/features/projects/components/admin-dialogs";
import { AdminOnly } from "@/features/users/components/AdminOnly";
import { AboutProject } from "@/features/projects/components/AboutProject";
import { MoreProjects } from "@/features/projects/components/MoreProjects";
import { ProjectViewBeacon } from "@/features/projects/components/ProjectViewBeacon";
import ProfileCard from "@/features/profile/components/ProfileCard";
import Footer from "@/components/layout/Footer";

interface ProjectDetailsPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Prerender every project at build time (all reads below are cached and
 * tagged, so edits refresh the page). Projects added later render on their
 * first visit behind loading.tsx and are then cached the same way.
 */
export async function generateStaticParams() {
  const projects = await getProjectSitemapEntries();
  // Cache Components requires at least one param; an unknown id 404s
  if (projects.length === 0) {
    return [{ id: "00000000-0000-0000-0000-000000000000" }];
  }
  return projects.map(({ id }) => ({ id }));
}

export async function generateMetadata({
  params,
}: ProjectDetailsPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return {};

  // Same cached query as the page below, so this costs no extra round trip
  const project = await getProjectById(id);
  if (!project) return { title: "Project not found" };

  return pageMetadata({
    title: project.title,
    description:
      toMetaDescription(richTextToPlainText(project.description ?? "")) ||
      `${project.title}, a project by ${siteConfig.name}.`,
    path: `/projects/${project.id}`,
    type: "article",
    keywords: project.techStacks ?? undefined,
    // Project screenshot as the share image; falls back to the site OG image
    image: project.image
      ? { url: project.image, alt: project.title }
      : undefined,
  });
}

const ProjectDetailsPage = async ({ params }: ProjectDetailsPageProps) => {
  const { id } = await params;

  // Fetch all data in parallel for speed
  if (!z.uuid().safeParse(id).success) notFound();

  const [project, likes, stats, engagement, comments, personalInfo, others] =
    await Promise.all([
      getProjectById(id),
      getProjectLikesPreview(id),
      getPublicPostStats(id),
      getPublicProjectEngagement(id),
      getProjectComments(id),
      getPersonalInfo(),
      getMoreProjects(id, 4),
    ]);

  if (!project) notFound();

  const titleId = `project-${project.id}-title`;

  return (
    <main
      id="main-content"
      className="min-h-screen px-4 py-14 md:px-10 lg:px-6 lg:py-18 xl:px-16"
    >
      <JsonLd
        data={projectPostJsonLd({
          project,
          authorImage: personalInfo?.profileImg,
          counts: stats,
        })}
      />
      <ProjectViewBeacon projectId={id} />
      <div className="mx-auto flex max-w-7xl flex-col gap-2 py-3 lg:flex-row lg:gap-4 lg:py-0 xl:gap-6">
        {/* Desktop only, as on the home page */}
        <aside aria-label="Author" className="hidden w-60 shrink-0 lg:block">
          {personalInfo && (
            <div className="sticky top-18.25">
              <ProfileCard personalInfo={personalInfo} />
            </div>
          )}
        </aside>

        <div className="w-full min-w-0 lg:max-w-160">
          {/* The post, as in the feed, with its comments open */}
          <article
            aria-labelledby={titleId}
            className="flex w-full flex-col gap-3 overflow-hidden rounded-lg bg-card px-3 py-2"
          >
            <PostAuthor
              personalInfo={personalInfo}
              createdAt={project.createdAt}
              actions={
                <>
                  <AdminOnly>
                    <ProjectFormDialog project={project} />
                    <DeleteProject project={project} redirectTo="/" />
                  </AdminOnly>
                  <PostMenu project={project} onProjectPage />
                </>
              }
            />

            <PostCaption
              title={project.title}
              description={project.description}
              techStacks={project.techStacks}
              titleId={titleId}
              headingLevel="h1"
            />

            <PostMedia
              title={project.title}
              image={project.image}
              previewLink={project.liveLink || project.githubLink}
              isFirst
            />

            <ProjectEngagementBar
              project={{ id, title: project.title }}
              initialEngagement={engagement}
              initialComments={comments}
              discussionId="discussion"
            />

            <section id="discussion" className="scroll-mt-20 pt-1 pb-3">
              <h2 className="sr-only">Comments</h2>
              <ProjectDiscussion
                projectId={id}
                initialPage={comments}
                ownerHeadline={personalInfo?.industryRole ?? ""}
              />
            </section>
          </article>
        </div>

        <aside
          aria-label="About this project and more"
          className="flex w-full shrink-0 flex-col gap-2 lg:w-70 xl:w-80"
        >
          <AboutProject project={project} />
          <EngagementCard projectId={id} stats={stats} likers={likes.top} />

          {/* Stays in view while the comments scroll; desktop only */}
          <div className="sticky top-18.25 hidden flex-col gap-4 lg:flex">
            <MoreProjects projects={others} />
            <Footer />
          </div>
        </aside>
      </div>
    </main>
  );
};

export default ProjectDetailsPage;
