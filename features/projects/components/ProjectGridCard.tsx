"use client";

import { memo } from "react";
import Image from "next/image";
import Link from "next/link";
import { richTextToPlainText } from "@/lib/rich-text";
import { cn } from "@/lib/utils";
import {
  EyeIcon,
  GlobeIcon,
  MessageCircleIcon,
  SendIcon,
  ThumbsUpIcon,
} from "lucide-react";
import { FaGithub } from "react-icons/fa";
import { fmt } from "@/components/shared/BarList";
import { Button } from "@/components/ui/button";
import { LinkPreview } from "@/components/ui/link-preview";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { AdminOnly } from "@/features/users/components/AdminOnly";
import {
  PROJECT_CATEGORIES,
  PROJECT_CATEGORY_LABELS,
  type ProjectCategory,
} from "../constants";
import type { ProjectGridItem } from "../types";
import {
  DeleteProject,
  FeaturedToggleButton,
  ProjectFormDialog,
} from "./admin-dialogs";

type GridCardProject =
  | ProjectGridItem
  | (ProjectType & {
      reactionsCount?: number;
      commentsCount?: number;
      sharesCount?: number;
    });

const MAX_INLINE_STACKS = 3;

function categoryLabelOf(category?: string | null) {
  if (
    category &&
    (PROJECT_CATEGORIES as readonly string[]).includes(category)
  ) {
    return PROJECT_CATEGORY_LABELS[category as ProjectCategory];
  }
  return "Project";
}

function CardTechStack({ techStacks }: { techStacks: string[] }) {
  if (techStacks.length === 0) return null;
  const visible = techStacks.slice(0, MAX_INLINE_STACKS);
  const overflowCount = techStacks.length - visible.length;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {visible.map((tech, idx) => (
        <span
          key={`${tech}-${idx}`}
          translate="no"
          className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
        >
          {tech}
        </span>
      ))}
      {overflowCount > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Show all ${techStacks.length} technologies`}
              className="cursor-pointer rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              +{overflowCount}
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64">
            <p className="mb-1.5 text-xs font-semibold text-foreground">
              Tech stack
            </p>
            <div translate="no" className="flex flex-wrap gap-1.5">
              {techStacks.map((tech, idx) => (
                <span
                  key={`${tech}-${idx}`}
                  className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                >
                  {tech}
                </span>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

function CardEngagementCounts({
  reactionsCount = 0,
  commentsCount = 0,
  sharesCount = 0,
}: {
  reactionsCount?: number;
  commentsCount?: number;
  sharesCount?: number;
}) {
  if (reactionsCount === 0 && commentsCount === 0 && sharesCount === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {reactionsCount > 0 && (
        <span className="inline-flex items-center gap-1 tabular-nums">
          <ThumbsUpIcon className="size-3.5" aria-hidden />
          {fmt(reactionsCount)}{" "}
          {reactionsCount === 1 ? "reaction" : "reactions"}
        </span>
      )}
      {commentsCount > 0 && (
        <span className="inline-flex items-center gap-1 tabular-nums">
          <MessageCircleIcon className="size-3.5" aria-hidden />
          {fmt(commentsCount)} {commentsCount === 1 ? "comment" : "comments"}
        </span>
      )}
      {sharesCount > 0 && (
        <span className="inline-flex items-center gap-1 tabular-nums">
          <SendIcon className="size-3.5" aria-hidden />
          {fmt(sharesCount)} {sharesCount === 1 ? "share" : "shares"}
        </span>
      )}
    </div>
  );
}

const ProjectGridCard = memo(
  ({
    project,
    isFirst = false,
    className,
  }: {
    project: GridCardProject;
    /** The page's largest paint: fetch the image right away. */
    isFirst?: boolean;
    className?: string;
  }) => {
    const categoryLabel = categoryLabelOf(project.category);
    const stacks = (project.techStacks ?? []).filter(
      (s) => s.trim().length > 0,
    );

    return (
      <article
        className={cn(
          "group/card flex h-full w-full flex-col overflow-hidden rounded-lg bg-card",
          className,
        )}
      >
        <Link
          href={`/projects/${project.id}`}
          className="relative aspect-video w-full overflow-hidden bg-muted"
          aria-label={`View details for ${project.title}`}
        >
          <Image
            src={project.image || "/empty-img.webp"}
            width={640}
            height={360}
            sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 400px"
            className="h-full w-full object-cover transition-transform duration-300 group-hover/card:scale-[1.02]"
            alt={`${project.title} preview`}
            loading={isFirst ? "eager" : undefined}
            fetchPriority={isFirst ? "high" : undefined}
          />
        </Link>

        <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary">
              {categoryLabel}
            </span>
            <AdminOnly>
              <div className="ml-auto flex items-center gap-2">
                <FeaturedToggleButton project={project} />
                <ProjectFormDialog project={project} />
                <DeleteProject project={project} />
              </div>
            </AdminOnly>
          </div>

          <div className="space-y-1">
            <h3
              title={project.title}
              className="line-clamp-1 text-base font-semibold text-foreground"
            >
              <Link
                href={`/projects/${project.id}`}
                className="hover:text-primary hover:underline"
              >
                {project.title}
              </Link>
            </h3>
            <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
              {richTextToPlainText(project.description ?? "") ||
                "No description provided."}
            </p>
          </div>

          <CardTechStack techStacks={stacks} />

          <div className="mt-auto flex flex-col gap-3 pt-1">
            <CardEngagementCounts
              reactionsCount={project.reactionsCount}
              commentsCount={project.commentsCount}
              sharesCount={project.sharesCount}
            />

            <div className="flex items-center gap-2 border-t pt-3">
              {project.githubLink && (
                <Button
                  asChild
                  variant="secondary"
                  size="sm"
                  className="min-w-0 flex-1 px-2 text-xs"
                >
                  <LinkPreview url={project.githubLink}>
                    <FaGithub className="size-3.5 shrink-0" aria-hidden />
                    GitHub
                  </LinkPreview>
                </Button>
              )}

              {project.liveLink && (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="min-w-0 flex-1 px-2 text-xs"
                >
                  <LinkPreview url={project.liveLink}>
                    <GlobeIcon className="size-3.5 shrink-0" aria-hidden />
                    Live
                  </LinkPreview>
                </Button>
              )}

              <Button
                asChild
                variant="default"
                size="sm"
                className="min-w-0 flex-1 px-2 text-xs"
              >
                <Link href={`/projects/${project.id}`}>
                  <EyeIcon className="size-3.5 shrink-0" aria-hidden />
                  Details
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </article>
    );
  },
);

ProjectGridCard.displayName = "ProjectGridCard";

export default ProjectGridCard;
