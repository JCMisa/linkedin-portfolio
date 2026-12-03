"use client";

import {
  useId,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";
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
import { cn } from "@/lib/utils";
import { REACTION_LABELS, type ReactionType } from "../constants";
import { useProjectLikers, type Liker } from "../hooks";
import type { ReactionSummary } from "../lib/reactions";
import { ReactionChip, ReactionIcon } from "./ReactionIcon";

/** One person who reacted: picture with their reaction, name, role label. */
export function LikerRow({ liker }: { liker: Omit<Liker, "likeId"> }) {
  const name = liker.userName || "Member";
  return (
    <div className="flex items-center gap-3">
      <span className="relative shrink-0">
        <PersonAvatar name={name} src={liker.userImage} className="size-9" />
        <ReactionChip
          type={liker.type}
          className="absolute -right-1 -bottom-0.5"
        />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold text-foreground">
          <span translate="no">{name}</span>
          <span className="sr-only">
            , reacted with {REACTION_LABELS[liker.type]}
          </span>
        </span>
        <span className="truncate text-xs text-muted-foreground capitalize">
          {liker.userRole || "Member"}
        </span>
      </div>
    </div>
  );
}

/** One tab's list, 20 people at a time as it scrolls. */
function LikersList({
  projectId,
  type,
}: {
  projectId: string;
  type: ReactionType | null;
}) {
  const likers = useProjectLikers(projectId, type, true);
  const people = likers.data?.pages.flatMap((page) => page.items) ?? [];

  if (likers.isPending) {
    return (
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
    );
  }

  if (likers.isError && people.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
        <p>Couldn&apos;t load reactions.</p>
        <Button variant="outline" size="sm" onClick={() => likers.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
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
  );
}

/** "All · 👍 12 · 👏 3" and the list under the chosen tab. */
function ReactionTabs({ projectId }: { projectId: string }) {
  const [selected, setSelected] = useState<ReactionType | null>(null);
  const id = useId();
  const all = useProjectLikers(projectId, null, true);
  const counts = all.data?.pages[0]?.counts ?? [];
  const total = counts.reduce((sum, r) => sum + r.count, 0);

  const tabs: { type: ReactionType | null; count: number }[] = [
    { type: null, count: total },
    ...counts,
  ];
  // A reaction can disappear while the dialog is open
  const active = tabs.some((t) => t.type === selected) ? selected : null;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const step = e.key === "ArrowRight" ? 1 : -1;
    const index = tabs.findIndex((t) => t.type === active);
    const next = (index + step + tabs.length) % tabs.length;
    setSelected(tabs[next].type);
    e.currentTarget.querySelectorAll("button")[next]?.focus();
  };

  return (
    <div className="flex min-w-0 flex-col">
      <div
        role="tablist"
        aria-label="Filter by reaction"
        onKeyDown={onKeyDown}
        data-drag-scroll
        className="no-scrollbar flex overflow-x-auto border-b px-3"
      >
        {tabs.map(({ type, count }) => (
          <button
            key={type ?? "all"}
            type="button"
            role="tab"
            id={`${id}-${type ?? "all"}`}
            aria-selected={type === active}
            aria-controls={`${id}-panel`}
            tabIndex={type === active ? 0 : -1}
            onClick={() => setSelected(type)}
            className={cn(
              "flex shrink-0 cursor-pointer items-center gap-1 border-b-2 border-transparent px-2.5 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent focus-visible:-outline-offset-2",
              type === active && "border-primary text-primary",
            )}
          >
            {type ? (
              <>
                <ReactionIcon type={type} className="size-4.5" />
                <span className="sr-only">{REACTION_LABELS[type]}</span>
              </>
            ) : (
              "All"
            )}
            {all.data && <span>{count}</span>}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-${active ?? "all"}`}
        className="no-scrollbar h-[min(24rem,55vh)] overflow-y-auto px-5 py-4"
      >
        <LikersList key={active ?? "all"} projectId={projectId} type={active} />
      </div>
    </div>
  );
}

/**
 * Everyone who reacted to a project, with a tab per reaction. Nothing loads
 * until it opens. `trigger` must be a single button.
 */
export function ReactionsDialog({
  projectId,
  total,
  trigger,
}: {
  projectId: string;
  total: number;
  trigger?: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        {trigger ?? (
          <button
            type="button"
            className="mt-2 w-full cursor-pointer rounded-md border-t border-border py-2 pt-4 text-center text-xs font-semibold text-primary transition-colors hover:bg-primary-soft"
          >
            View all {total} reactions
          </button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-[calc(100%-2rem)] gap-0 bg-card p-0 sm:max-w-md">
        <DialogHeader className="px-5 pt-4 pb-1">
          <DialogTitle>Reactions</DialogTitle>
          <DialogDescription className="sr-only">
            People who reacted to this project
          </DialogDescription>
        </DialogHeader>
        <ReactionTabs projectId={projectId} />
      </DialogContent>
    </Dialog>
  );
}

/** The left side of a post's stats row: top reactions and how many. */
export function ReactionsStat({
  projectId,
  summary: { myReaction, total, top },
}: {
  projectId: string;
  summary: ReactionSummary;
}) {
  if (total === 0) return null;

  const others = total - 1;
  const label = !myReaction
    ? String(total)
    : others === 0
      ? "You"
      : `You and ${others} ${others === 1 ? "other" : "others"}`;

  return (
    <ReactionsDialog
      projectId={projectId}
      total={total}
      trigger={
        <StatButton>
          <span aria-hidden className="flex -space-x-1">
            {top.map((r, i) => (
              <ReactionChip
                key={r.type}
                type={r.type}
                // The most used sits on top of the stack
                className={cn("relative", ["z-20", "z-10", "z-0"][i])}
              />
            ))}
          </span>
          <span className="truncate">{label}</span>
          <span className="sr-only">
            {myReaction ? "reacted" : "reactions"}, see who
          </span>
        </StatButton>
      }
    />
  );
}

/** Passes through what DialogTrigger adds (ref, aria, onClick). */
function StatButton(props: ComponentProps<"button">) {
  return (
    <button
      {...props}
      type="button"
      className="flex min-w-0 cursor-pointer items-center gap-1 rounded-sm hover:text-primary hover:underline"
    />
  );
}
