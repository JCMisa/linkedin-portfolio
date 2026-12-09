"use client";

import { useState } from "react";
import Image from "next/image";
import {
  BriefcaseBusinessIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  LoaderCircleIcon,
  PenBoxIcon,
  Trash2Icon,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ExperiencesType } from "@/db/schema";
import { SingleExperienceEditorDialog } from "@/features/profile/components/dialogs/admin-dialogs";
import { cn } from "@/lib/utils";
import type { ExperienceEntry } from "../../lib/experience-dashboard";

const DESC_PREVIEW_LIMIT = 220;

const DATE_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatDate(dateStr: string) {
  if (!dateStr) return "Present";
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? new Date(`${dateStr}T00:00:00.000Z`)
    : new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? dateStr : DATE_FMT.format(parsed);
}

function OwnerActions({
  entry,
  rawExperience,
  onUpdate,
  onDelete,
}: {
  entry: ExperienceEntry;
  rawExperience: ExperiencesType;
  onUpdate: (updated: ExperiencesType) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(entry.id);
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="ml-auto flex shrink-0 items-center gap-1">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={`Edit ${entry.title}`}
            onClick={() => setEditOpen(true)}
            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <PenBoxIcon className="size-4" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent>Edit experience</TooltipContent>
      </Tooltip>

      <SingleExperienceEditorDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        experience={rawExperience}
        onSave={(updated) => onUpdate(updated as ExperiencesType)}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogTrigger asChild>
          <button
            type="button"
            aria-label={`Delete ${entry.title}`}
            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-destructive"
          >
            <Trash2Icon className="size-4" aria-hidden />
          </button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this experience?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes “{entry.title}” from your profile and experience
              timeline.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive hover:bg-destructive/90"
            >
              {deleting ? (
                <LoaderCircleIcon className="size-4 animate-spin" />
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/**
 * One experience entry on /experiences: company subtitle, duration badge,
 * Current indicator, expandable description, skill pills, optional banner,
 * and preserved #experience-<id> anchor for search links.
 */
export function ExperienceCard({
  entry,
  rawExperience,
  isLast,
  isOwner,
  onUpdate,
  onDelete,
}: {
  entry: ExperienceEntry;
  rawExperience: ExperiencesType;
  isLast: boolean;
  isOwner: boolean;
  onUpdate: (updated: ExperiencesType) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const shouldTruncate = entry.description.length > DESC_PREVIEW_LIMIT;

  return (
    <div
      id={`experience-${entry.id}`}
      className="relative flex scroll-mt-20 gap-4"
    >
      {/* Desktop timeline rail */}
      <div className="hidden shrink-0 flex-col items-center pt-6 sm:flex">
        <span
          aria-hidden
          className={cn(
            "size-3 shrink-0 rounded-full bg-primary",
            entry.isCurrent
              ? "ring-4 ring-primary/25"
              : "ring-4 ring-background",
          )}
        />
        {!isLast && <div className="mt-2 w-0.5 flex-1 bg-border" />}
      </div>

      <article className="min-w-0 flex-1 rounded-lg bg-card p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
            <BriefcaseBusinessIcon className="size-5" aria-hidden />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-foreground">
                  {entry.title}
                </h3>
                {entry.company && (
                  <p className="truncate text-sm font-medium text-foreground/85">
                    {entry.company}
                  </p>
                )}
              </div>

              {isOwner && (
                <OwnerActions
                  entry={entry}
                  rawExperience={rawExperience}
                  onUpdate={onUpdate}
                  onDelete={onDelete}
                />
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <CalendarIcon className="size-3.5 shrink-0" aria-hidden />
                {formatDate(entry.dateFrom)} – {formatDate(entry.dateTo)}
              </span>
              {entry.durationLabel && <span>· {entry.durationLabel}</span>}
              {entry.isCurrent && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary">
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full bg-primary"
                  />
                  Current
                </span>
              )}
            </div>
          </div>
        </div>

        {entry.description && (
          <div className="mt-3 sm:pl-14">
            <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
              {shouldTruncate && !expanded
                ? `${entry.description.slice(0, DESC_PREVIEW_LIMIT).trimEnd()}…`
                : entry.description}
            </p>
            {shouldTruncate && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-expanded={expanded}
                onClick={() => setExpanded((v) => !v)}
                className="mt-1 h-auto px-0 text-xs font-semibold text-primary hover:bg-transparent hover:underline"
              >
                {expanded ? (
                  <>
                    Show less <ChevronUpIcon className="size-3.5" aria-hidden />
                  </>
                ) : (
                  <>
                    Show more{" "}
                    <ChevronDownIcon className="size-3.5" aria-hidden />
                  </>
                )}
              </Button>
            )}
          </div>
        )}

        {entry.skills.length > 0 && (
          <div translate="no" className="mt-3 flex flex-wrap gap-1.5 sm:pl-14">
            {entry.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
              >
                {skill}
              </span>
            ))}
          </div>
        )}

        {entry.bannerImg && (
          <div className="mt-4 sm:pl-14">
            <div className="relative aspect-video max-h-64 w-full overflow-hidden rounded-md border bg-muted">
              <Image
                src={entry.bannerImg}
                alt={`${entry.title} banner`}
                fill
                sizes="(max-width: 768px) 100vw, 720px"
                className="object-cover"
              />
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
