"use client";

import { useState } from "react";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { ListEnd } from "@/components/shared/ListEnd";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useProjectLikers, type Liker } from "../hooks";

/** One person who liked a project: picture, name, role label. */
export function LikerRow({ liker }: { liker: Omit<Liker, "likeId"> }) {
  const name = liker.userName || "Member";
  return (
    <div className="flex items-center gap-3">
      <PersonAvatar name={name} src={liker.userImage} className="size-9" />
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold text-foreground">
          {name}
        </span>
        <span className="truncate text-xs text-muted-foreground capitalize">
          {liker.userRole || "Member"}
        </span>
      </div>
    </div>
  );
}

/**
 * "View all N reactions": a dialog listing everyone who liked the project,
 * 20 at a time as it scrolls. Nothing loads until it opens.
 */
export function ReactionsDialog({
  projectId,
  total,
}: {
  projectId: string;
  total: number;
}) {
  const [open, setOpen] = useState(false);
  const likers = useProjectLikers(projectId, open);
  const people = likers.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="mt-2 w-full cursor-pointer rounded-md border-t border-border py-2 pt-4 text-center text-xs font-semibold text-primary transition-colors hover:bg-primary-soft"
        >
          View all {total} reactions
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md gap-0 p-0">
        <DialogHeader className="border-b px-5 py-4">
          <DialogTitle>Reactions</DialogTitle>
          <DialogDescription>
            {total} {total === 1 ? "person likes" : "people like"} this project
          </DialogDescription>
        </DialogHeader>
        <div className="no-scrollbar max-h-[60vh] overflow-y-auto px-5 py-4">
          {likers.isPending ? (
            <div className="flex flex-col gap-4" aria-busy>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
              ))}
            </div>
          ) : likers.isError && people.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
              <p>Couldn&apos;t load reactions.</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => likers.refetch()}
              >
                Try again
              </Button>
            </div>
          ) : (
            <>
              <ul className="flex flex-col gap-4">
                {people.map((liker) => (
                  <li key={liker.likeId}>
                    <LikerRow liker={liker} />
                  </li>
                ))}
              </ul>
              <ListEnd
                query={likers}
                itemCount={people.length}
                noun="people"
                showEnd={false}
              />
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
