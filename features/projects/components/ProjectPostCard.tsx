"use client";

import { AdminOnly } from "@/features/users/components/AdminOnly";

import { Separator } from "@/components/ui/separator";
import {
  EarthIcon,
  ExternalLinkIcon,
  MessageSquareMoreIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useProjectReaction } from "@/features/projects/hooks";
import dynamic from "next/dynamic";
import { CommentSkeleton } from "@/components/shared/skeletons";
import { useNow } from "@/hooks/use-now";
import { timeAgo } from "@/lib/time";

/** Comments load with their code the first time a post's comments open. */
const CommentsSection = dynamic(
  () => import("./CommentsSection").then((m) => m.CommentsSection),
  {
    loading: () => (
      <div className="flex flex-col gap-4 pt-1 pb-3" aria-busy>
        <CommentSkeleton />
      </div>
    ),
  },
);
import { DeleteProject, ProjectFormDialog } from "./admin-dialogs";
import { PersonalInfoType } from "@/db/schema";
import { OptimizedProject } from "@/features/projects/types";
import { cn } from "@/lib/utils";
import { hashtag, linkDomain } from "../lib/post";
import { ActivityLine, useDismissedActivity } from "./ActivityLine";
import { ClampedText } from "./ClampedText";
import { PostMenu } from "./PostMenu";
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
  const [showComments, setShowComments] = useState(false);
  /** Opened with the Comment button: put the cursor in the box. */
  const [focusComposer, setFocusComposer] = useState(false);
  const { summary, react } = useProjectReaction(project);
  const [activityHidden, hideActivity] = useDismissedActivity(project.id);
  const now = useNow();

  const titleId = `project-${project.id}-title`;
  const commentsId = `project-${project.id}-comments`;
  const projectHref = `/projects/${project.id}`;
  const { commentsCount, sharesCount } = project;
  const activity = activityHidden ? null : project.activity;
  const techStacks = project.techStacks ?? [];
  /** The link preview card shows the live demo, or else the code. */
  const previewLink = project.liveLink || project.githubLink;

  const adminActions = (
    <AdminOnly>
      <ProjectFormDialog project={project} />
      <DeleteProject project={project} />
    </AdminOnly>
  );

  return (
    <article
      aria-labelledby={titleId}
      className="flex w-full flex-col gap-3 overflow-hidden rounded-lg bg-card px-3 py-2"
    >
      {activity && (
        <ActivityLine
          activity={activity}
          actions={adminActions}
          onDismiss={hideActivity}
        />
      )}

      {/* Author */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <Image
            src={personalInfo.profileImg || "/empty-img.webp"}
            alt=""
            width={48}
            height={48}
            className="size-12 flex-none rounded-full object-cover"
          />
          <div className="flex min-w-0 flex-col">
            <Link
              href="/profile"
              className="w-fit max-w-full truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
            >
              {personalInfo.name}
            </Link>
            <p className="truncate text-xs text-muted-foreground">
              {personalInfo.industryRole}
            </p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              {now && (
                <>
                  <time dateTime={new Date(project.createdAt).toISOString()}>
                    {timeAgo(project.createdAt, now)}
                  </time>
                  <span aria-hidden>·</span>
                </>
              )}
              <EarthIcon className="size-3.5" />
              <span className="sr-only">Public</span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* The owner's buttons sit on the activity line when there is one */}
          {!activity && adminActions}
          <PostMenu project={project} />
        </div>
      </div>

      {/* Caption */}
      <div className="flex flex-col gap-1">
        <ClampedText as="div" className="whitespace-normal">
          {(expanded) => (
            <>
              <h2 id={titleId} className="font-semibold text-foreground">
                <Link
                  href={projectHref}
                  className="hover:text-primary hover:underline"
                >
                  {project.title}
                </Link>
              </h2>
              {project.description && (
                <p className="whitespace-pre-wrap">
                  {/* A blank line would spend one of the three on "…" */}
                  {expanded
                    ? project.description
                    : project.description.replace(/\n\s*\n/g, "\n")}
                </p>
              )}
            </>
          )}
        </ClampedText>

        {techStacks.length > 0 && (
          <ul aria-label="Tech stack" className="flex flex-wrap gap-x-1.5">
            {techStacks.map((tech) => (
              <li key={tech} className="max-w-full">
                <Link
                  href={`/projects?q=${encodeURIComponent(tech)}`}
                  prefetch={false}
                  className="block truncate text-sm font-semibold text-primary hover:underline"
                >
                  {hashtag(tech)}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Image and link preview, edge to edge */}
      <div className="-mx-3">
        <Link href={projectHref} className="block bg-muted" tabIndex={-1}>
          <Image
            src={project.image || "/empty-img.webp"}
            alt={`${project.title} preview`}
            width={800}
            height={600}
            sizes="(max-width: 768px) 100vw, 640px"
            // The first post's image is the page's largest paint: fetch it now
            loading={isFirst ? "eager" : undefined}
            fetchPriority={isFirst ? "high" : undefined}
            className="h-auto w-full object-contain sm:max-h-150"
          />
        </Link>

        {previewLink && (
          <a
            href={previewLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 bg-muted px-3 py-2 transition-colors hover:bg-accent focus-visible:-outline-offset-2"
          >
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-xs text-muted-foreground">
                {linkDomain(previewLink)}
              </span>
              <span className="truncate text-sm font-semibold text-foreground">
                {project.title}
              </span>
            </span>
            <ExternalLinkIcon className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
      </div>

      {/* Stats: reactions on the left, comments and shares on the right */}
      {(summary.total > 0 || commentsCount > 0 || sharesCount > 0) && (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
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
      <div className="flex items-center gap-1 pb-1">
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
      </div>

      {showComments && (
        <div id={commentsId}>
          <CommentsSection
            projectId={project.id}
            ownerHeadline={personalInfo.industryRole}
            autoFocus={focusComposer}
            className="pt-1 pb-3"
          />
        </div>
      )}
    </article>
  );
};

export default ProjectPostCard;
