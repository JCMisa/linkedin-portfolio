"use client";

import { AdminOnly } from "@/features/users/components/AdminOnly";

import { Separator } from "@/components/ui/separator";
import { MessageSquareMoreIcon } from "lucide-react";
import { useState } from "react";
import { useProjectReaction } from "@/features/projects/hooks";
import dynamic from "next/dynamic";
import { CommentSkeleton } from "@/components/shared/skeletons";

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
import {
  DeleteProject,
  FeaturedToggleButton,
  ProjectFormDialog,
} from "./admin-dialogs";
import { PersonalInfoType } from "@/db/schema";
import { OptimizedProject } from "@/features/projects/types";
import { cn } from "@/lib/utils";
import { ActivityLine, useDismissedActivity } from "./ActivityLine";
import { PostAuthor } from "./PostAuthor";
import { PostCaption } from "./PostCaption";
import { PostMedia } from "./PostMedia";
import { PostMenu } from "./PostMenu";
import { postActionClass, PostStats } from "./PostStats";
import { ReactionButton } from "./ReactionButton";
import { ShareMenu } from "./ShareMenu";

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

  const titleId = `project-${project.id}-title`;
  const commentsId = `project-${project.id}-comments`;
  const projectHref = `/projects/${project.id}`;
  const { commentsCount, sharesCount } = project;
  const activity = activityHidden ? null : project.activity;

  const adminActions = (
    <AdminOnly>
      <FeaturedToggleButton project={project} />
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

      <PostAuthor
        personalInfo={personalInfo}
        createdAt={project.createdAt}
        actions={
          <>
            {/* The owner's buttons sit on the activity line when there is one */}
            {!activity && adminActions}
            <PostMenu project={project} />
          </>
        }
      />

      <PostCaption
        title={project.title}
        description={project.description}
        techStacks={project.techStacks}
        titleId={titleId}
        href={projectHref}
        clamp
      />

      <PostMedia
        title={project.title}
        image={project.image}
        previewLink={project.liveLink || project.githubLink}
        href={projectHref}
        isFirst={isFirst}
      />

      <PostStats
        projectId={project.id}
        summary={summary}
        commentsCount={commentsCount}
        sharesCount={sharesCount}
        commentsButton={{
          onClick: () => setShowComments(!showComments),
          "aria-expanded": showComments,
          "aria-controls": commentsId,
        }}
      />

      <Separator />

      {/* Actions */}
      <div className="flex items-center gap-1 pb-1">
        <ReactionButton
          reaction={summary.myReaction}
          onReact={react}
          className={postActionClass}
        />

        <button
          type="button"
          onClick={() => {
            setFocusComposer(!showComments);
            setShowComments(!showComments);
          }}
          aria-expanded={showComments}
          aria-controls={commentsId}
          className={cn(postActionClass, showComments && "text-primary")}
        >
          <MessageSquareMoreIcon className="size-5" />
          Comment
        </button>

        <ShareMenu project={project} className={postActionClass} />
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
