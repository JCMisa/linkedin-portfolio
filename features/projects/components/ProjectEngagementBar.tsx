"use client";

import { MessageSquareMoreIcon } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { DEFAULT_COMMENT_SORT } from "../constants";
import {
  useProjectComments,
  useProjectEngagement,
  useProjectPageReaction,
  type CommentsPage,
} from "../hooks";
import type { ProjectEngagement } from "../types";
import { postActionClass, PostStats } from "./PostStats";
import { ReactionButton } from "./ReactionButton";
import { ShareMenu } from "./ShareMenu";

/**
 * The project page's stats row and action bar, as on a feed post. The
 * comment controls jump to the discussion further down (`discussionId`).
 */
export function ProjectEngagementBar({
  project,
  initialEngagement,
  initialComments,
  discussionId,
}: {
  project: { id: string; title: string };
  initialEngagement: ProjectEngagement;
  initialComments: CommentsPage;
  discussionId: string;
}) {
  const engagement = useProjectEngagement(project.id, initialEngagement);
  const react = useProjectPageReaction(project.id, engagement);
  // The same query as the thread below, so the count follows it
  const { total } = useProjectComments(
    project.id,
    DEFAULT_COMMENT_SORT,
    initialComments,
  );

  const toDiscussion = () => {
    const section = document.getElementById(discussionId);
    section?.scrollIntoView({ block: "start", behavior: "smooth" });
    // Signed out, the composer is a sign-in link and there's no text box
    section?.querySelector("textarea")?.focus({ preventScroll: true });
  };

  return (
    <div className="flex flex-col gap-3">
      <PostStats
        projectId={project.id}
        summary={engagement}
        commentsCount={total}
        sharesCount={engagement.sharesCount}
        commentsButton={{ onClick: toDiscussion }}
      />
      <Separator />
      <div className="flex items-center gap-1">
        <ReactionButton
          reaction={engagement.myReaction}
          onReact={react}
          className={postActionClass}
        />
        <button
          type="button"
          onClick={toDiscussion}
          className={postActionClass}
        >
          <MessageSquareMoreIcon className="size-5" />
          Comment
        </button>
        <ShareMenu project={project} className={postActionClass} />
      </div>
    </div>
  );
}
