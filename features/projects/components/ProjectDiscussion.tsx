"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import { CommentsSection } from "./CommentsSection";

type Props = Omit<ComponentProps<typeof CommentsSection>, "linkedCommentId">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function LinkedFromUrl(props: Props) {
  const id = useSearchParams().get("comment");
  return (
    <CommentsSection
      {...props}
      linkedCommentId={id && UUID.test(id) ? id : undefined}
    />
  );
}

/**
 * The project page's comments, opening the one a "?comment=<id>" link names.
 * The URL is request data, so the plain comments stay in the static shell.
 */
export function ProjectDiscussion(props: Props) {
  return (
    <Suspense fallback={<CommentsSection {...props} />}>
      <LinkedFromUrl {...props} />
    </Suspense>
  );
}
