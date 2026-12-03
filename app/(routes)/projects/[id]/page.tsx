import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageMetadata, siteConfig, toMetaDescription } from "@/lib/seo";
import { z } from "zod";
import Link from "next/link";
import { Globe, ThumbsUp, ArrowLeft } from "lucide-react";
import { CommentsSection } from "@/features/projects/components/CommentsSection";
import { getPersonalInfo } from "@/features/profile/queries";
import { FaGithub } from "react-icons/fa";
import {
  getProjectById,
  getProjectComments,
  getProjectLikesPreview,
  getProjectSitemapEntries,
  getPublicProjectEngagement,
} from "@/features/projects/queries";
import { ProjectEngagementBar } from "@/features/projects/components/ProjectEngagementBar";
import {
  LikerRow,
  ReactionsDialog,
} from "@/features/projects/components/Reactions";
import { EmptyState } from "@/components/shared/EmptyState";
import { PostAuthor } from "@/features/projects/components/PostAuthor";
import { PostCaption } from "@/features/projects/components/PostCaption";
import { PostMedia } from "@/features/projects/components/PostMedia";
import { PostMenu } from "@/features/projects/components/PostMenu";
import {
  DeleteProject,
  ProjectFormDialog,
} from "@/features/projects/components/admin-dialogs";
import { AdminOnly } from "@/features/users/components/AdminOnly";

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
      toMetaDescription(project.description) ||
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

  const [project, likes, engagement, comments, personalInfo] =
    await Promise.all([
      getProjectById(id),
      getProjectLikesPreview(id),
      getPublicProjectEngagement(id),
      getProjectComments(id),
      getPersonalInfo(),
    ]);

  if (!project) notFound();

  const titleId = `project-${project.id}-title`;

  return (
    <main
      id="main-content"
      className="min-h-screen bg-secondary/30 px-4 py-13 md:px-10 lg:px-16 lg:py-17"
    >
      <div className="mx-auto max-w-6xl">
        {/* Back Button */}
        <Link
          href="/"
          className="group mb-6 flex w-fit items-center gap-2 text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1" />
          <span className="text-sm font-medium">Back to feed</span>
        </Link>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* LEFT COLUMN: Main Content */}
          <div className="flex flex-col gap-6 lg:col-span-2">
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
                <CommentsSection
                  projectId={id}
                  initialPage={comments}
                  ownerHeadline={personalInfo?.industryRole ?? ""}
                />
              </section>
            </article>
          </div>

          {/* RIGHT COLUMN: Sidebar Details */}
          <div className="flex flex-col gap-6">
            {/* Actions & Links Card */}
            <section className="rounded-lg bg-card p-6">
              <h2 className="mb-4 text-base font-semibold text-foreground">
                Project links
              </h2>
              <div className="flex flex-col gap-3">
                {project.liveLink && (
                  <Link
                    href={project.liveLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-2.5 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
                  >
                    <Globe className="size-4" />
                    Live demo
                  </Link>
                )}
                {project.githubLink && (
                  <Link
                    href={project.githubLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-full border border-primary py-2.5 font-semibold text-primary transition-colors hover:bg-primary/5"
                  >
                    <FaGithub className="size-4" />
                    Source code
                  </Link>
                )}
              </div>
            </section>

            {/* Tech Stack Card */}
            <section className="rounded-lg bg-card p-6">
              <h2 className="mb-4 text-base font-semibold text-foreground">
                Tech stack
              </h2>
              <div className="flex flex-wrap gap-2">
                {project.techStacks?.map((tech: string) => (
                  <span
                    key={tech}
                    className="rounded-md border border-border bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </section>

            {/* People who liked this project */}
            <section className="rounded-lg bg-card p-6">
              <div className="mb-4 flex items-center gap-2">
                <div className="rounded-full bg-primary/10 p-1.5">
                  <ThumbsUp className="size-4 fill-primary text-primary" />
                </div>
                <h2 className="text-base font-semibold text-foreground">
                  Reactions ({likes.total})
                </h2>
              </div>

              <div className="flex flex-col gap-4">
                {likes.top.map((liker) => (
                  <LikerRow key={liker.likeId} liker={liker} />
                ))}

                {/* The newest 5 here; everyone in a dialog */}
                {likes.total > likes.top.length ? (
                  <ReactionsDialog projectId={id} total={likes.total} />
                ) : likes.total === 0 ? (
                  <EmptyState
                    size="compact"
                    icon={ThumbsUp}
                    title="No reactions yet"
                    description="Be the first to react to this project."
                  />
                ) : null}
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
};

export default ProjectDetailsPage;
