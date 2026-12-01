"use client";

import { AdminOnly } from "@/features/users/components/AdminOnly";

import { Separator } from "@/components/ui/separator";
import {
  ChevronRightIcon,
  EarthIcon,
  EyeIcon,
  MessageSquareMoreIcon,
  MoreHorizontalIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useProjectReaction } from "@/features/projects/hooks";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import dynamic from "next/dynamic";
import { CommentSkeleton } from "@/components/shared/skeletons";
import { timeAgo } from "@/lib/time";

/** Comments load with their code the first time a post's comments open. */
const CommentsSection = dynamic(
  () => import("./CommentsSection").then((m) => m.CommentsSection),
  {
    loading: () => (
      <div className="flex flex-col gap-4 px-2 pt-1 pb-3" aria-busy>
        <CommentSkeleton />
      </div>
    ),
  },
);
import { DeleteProject, ProjectFormDialog } from "./admin-dialogs";
import { PersonalInfoType } from "@/db/schema";
import { OptimizedProject } from "@/features/projects/types";
import { cn } from "@/lib/utils";
import { ReactionButton } from "./ReactionButton";
import { ReactionsStat } from "./Reactions";
import { ShareMenu } from "./ShareMenu";

/** LinkedIn-style action bar button: icon over label on mobile, side by side from sm. */
const actionClass =
  "flex flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-2 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50 sm:flex-row sm:gap-1.5 sm:text-sm";

const ProjectPostCard = ({
  project,
  personalInfo,
  isFirst = false,
}: {
  project: OptimizedProject;
  personalInfo: PersonalInfoType;
  isFirst?: boolean;
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showComments, setShowComments] = useState(false);
  /** Opened with the Comment button: put the cursor in the box. */
  const [focusComposer, setFocusComposer] = useState(false);
  const { summary, react } = useProjectReaction(project);

  const titleId = `project-${project.id}-title`;
  const commentsId = `project-${project.id}-comments`;
  const { commentsCount, sharesCount } = project;

  const externalLinks = [
    { label: "GitHub", href: project.githubLink, primary: false },
    { label: "Live demo", href: project.liveLink, primary: true },
  ];

  return (
    <article
      aria-labelledby={titleId}
      className="flex w-full flex-col items-start gap-3 overflow-hidden rounded-lg bg-card px-3 py-2"
    >
      {/* Header: latest commenter */}
      <div className="flex w-full items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {project.latestCommenter ? (
            <>
              <Image
                src={project.latestCommenter.image || "/empty-img.webp"}
                alt=""
                width={24}
                height={24}
                className="size-6 shrink-0 rounded-full object-cover"
              />
              <p className="truncate text-xs">
                <span className="font-semibold">
                  {project.latestCommenter.name}
                </span>{" "}
                <span className="text-muted-foreground">commented on this</span>
              </p>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              Be the first to comment
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <AdminOnly>
            <ProjectFormDialog project={project} />
            <DeleteProject project={project} />
          </AdminOnly>
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href="/projects"
                aria-label="More projects"
                className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <ChevronRightIcon className="size-4" />
              </Link>
            </TooltipTrigger>
            <TooltipContent>
              <p>More projects</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      <Separator />

      {/* Author + title */}
      <div className="flex w-full items-start justify-between gap-2 px-2">
        <div className="flex min-w-0 items-start gap-2">
          <Image
            src={personalInfo.profileImg || "/empty-img.webp"}
            alt=""
            width={48}
            height={48}
            className="size-12 flex-none rounded-full object-cover"
          />
          <div className="flex min-w-0 flex-col">
            <h2
              id={titleId}
              className="line-clamp-2 text-sm font-semibold text-foreground capitalize"
            >
              <Link
                href={`/projects/${project.id}`}
                className="hover:text-primary hover:underline"
              >
                {project.title}
              </Link>
            </h2>
            <p className="line-clamp-1 text-xs text-muted-foreground">
              {project.techStacks && project.techStacks.length > 0
                ? project.techStacks.join(" · ")
                : "No tech stack listed"}
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <time dateTime={new Date(project.createdAt).toISOString()}>
                {timeAgo(project.createdAt, new Date())}
              </time>
              <span aria-hidden>·</span>
              <EarthIcon className="size-3.5" />
              <span className="sr-only">Public</span>
            </p>
          </div>
        </div>

        <Popover>
          <PopoverTrigger
            aria-label={`Links for ${project.title}`}
            className="shrink-0 cursor-pointer rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <MoreHorizontalIcon className="size-4" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="flex w-auto flex-col items-stretch gap-2 bg-card"
          >
            {externalLinks.map((link) =>
              link.href ? (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    "min-w-32 rounded-full px-5 py-1 text-center text-xs font-semibold transition-colors",
                    link.primary
                      ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                      : "border border-input text-muted-foreground hover:bg-accent",
                  )}
                >
                  {link.label}
                </a>
              ) : (
                <span
                  key={link.label}
                  aria-disabled
                  className="min-w-32 rounded-full border border-dashed px-5 py-1 text-center text-xs text-muted-foreground"
                >
                  No {link.label.toLowerCase()} link
                </span>
              ),
            )}
          </PopoverContent>
        </Popover>
      </div>

      {/* Description */}
      <div className="flex w-full flex-col gap-1 px-2">
        <p
          className={cn(
            "text-sm whitespace-pre-wrap",
            !isExpanded && "line-clamp-3",
          )}
        >
          {project.description || "No description provided."}
        </p>
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          className="w-fit cursor-pointer rounded-sm text-xs font-semibold text-muted-foreground hover:text-primary hover:underline"
        >
          {isExpanded ? "Show less" : "…more"}
        </button>
      </div>

      {/* Project image */}
      <Link href={`/projects/${project.id}`} className="w-full" tabIndex={-1}>
        <Image
          src={project.image || "/empty-img.webp"}
          alt={`${project.title} preview`}
          width={800}
          height={600}
          sizes="(max-width: 768px) 100vw, 640px"
          // The first post's image is the page's largest paint: fetch it now
          loading={isFirst ? "eager" : undefined}
          fetchPriority={isFirst ? "high" : undefined}
          className="h-auto w-full rounded-md border object-cover"
        />
      </Link>

      {/* Stats: reactions on the left, comments and shares on the right */}
      {(summary.total > 0 || commentsCount > 0 || sharesCount > 0) && (
        <div className="flex w-full items-center justify-between gap-2 px-2 text-xs text-muted-foreground">
          <ReactionsStat projectId={project.id} summary={summary} />

          <div className="ml-auto flex shrink-0 items-center gap-1">
            {commentsCount > 0 && (
              <button
                type="button"
                onClick={() => setShowComments(!showComments)}
                aria-expanded={showComments}
                aria-controls={commentsId}
                className="cursor-pointer rounded-sm hover:text-primary hover:underline"
              >
                {commentsCount} {commentsCount === 1 ? "comment" : "comments"}
              </button>
            )}
            {commentsCount > 0 && sharesCount > 0 && <span aria-hidden>·</span>}
            {sharesCount > 0 && (
              <span>
                {sharesCount} {sharesCount === 1 ? "share" : "shares"}
              </span>
            )}
          </div>
        </div>
      )}

      <Separator />

      {/* Actions */}
      <div className="flex w-full items-center gap-1 pb-1">
        <ReactionButton
          reaction={summary.myReaction}
          onReact={react}
          className={actionClass}
        />

        <button
          type="button"
          onClick={() => {
            setFocusComposer(!showComments);
            setShowComments(!showComments);
          }}
          aria-expanded={showComments}
          aria-controls={commentsId}
          className={cn(actionClass, showComments && "text-primary")}
        >
          <MessageSquareMoreIcon className="size-5" />
          Comment
        </button>

        <ShareMenu project={project} className={actionClass} />

        <Link href={`/projects/${project.id}`} className={actionClass}>
          <EyeIcon className="size-5" />
          View
        </Link>
      </div>

      {showComments && (
        <div id={commentsId} className="w-full">
          <CommentsSection
            projectId={project.id}
            ownerHeadline={personalInfo.industryRole}
            autoFocus={focusComposer}
            className="px-2 pt-1 pb-3"
          />
        </div>
      )}
    </article>
  );
};

export default ProjectPostCard;
