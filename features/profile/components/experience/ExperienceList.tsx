"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BriefcaseBusinessIcon,
  PlusIcon,
  SearchIcon,
  SearchXIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import type { ExperiencesType, SkillsType } from "@/db/schema";
import { updateExperiences } from "@/features/profile/actions";
import { SingleExperienceEditorDialog } from "@/features/profile/components/dialogs/admin-dialogs";
import { useCurrentUser } from "@/features/users/hooks";
import { getActionError } from "@/lib/action-result";
import { richTextToPlainText } from "@/lib/rich-text";
import { cn } from "@/lib/utils";
import {
  buildExperienceDashboard,
  type ExperienceEntry,
} from "../../lib/experience-dashboard";
import { useExperienceFilters } from "../../use-experience-filters";
import { ExperienceCard } from "./ExperienceCard";

interface ExperienceListProps {
  initialExperiences: ExperiencesType[];
  initialEntries: ExperienceEntry[];
  skillsCatalog: SkillsType[];
}

function matchesFilter(
  entry: ExperienceEntry,
  query: string,
  onlyCurrent: boolean,
) {
  if (onlyCurrent && !entry.isCurrent) return false;
  if (!query) return true;
  const hay = [
    entry.title,
    entry.company ?? "",
    richTextToPlainText(entry.description),
    ...entry.skills,
  ]
    .join(" ")
    .toLowerCase();
  return query
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

/**
 * Filterable timeline list of redesigned experience cards for /experiences.
 */
export default function ExperienceList({
  initialExperiences,
  initialEntries,
  skillsCatalog,
}: ExperienceListProps) {
  const headingId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { isAdmin: isOwner } = useCurrentUser();
  const { search, setSearch, status, setStatus, reset } =
    useExperienceFilters();

  const [experiences, setExperiences] =
    useState<ExperiencesType[]>(initialExperiences);
  const [entries, setEntries] = useState<ExperienceEntry[]>(initialEntries);
  const [addOpen, setAddOpen] = useState(false);

  const persistExperiences = async (
    next: ExperiencesType[],
    successMsg?: string,
  ) => {
    const prevExp = experiences;
    const prevEntries = entries;
    setExperiences(next);
    setEntries(
      buildExperienceDashboard(next, skillsCatalog, new Date()).entries,
    );

    try {
      const result = await updateExperiences({ experiences: next });
      const error = getActionError(result);
      if (error || !result?.data) {
        setExperiences(prevExp);
        setEntries(prevEntries);
        toast.error(error ?? "Couldn't save your changes. Please try again.");
        return;
      }
      const saved = result.data.experiences as ExperiencesType[];
      setExperiences(saved);
      setEntries(
        buildExperienceDashboard(saved, skillsCatalog, new Date()).entries,
      );
      if (successMsg) toast.success(successMsg);
      router.refresh();
    } catch {
      setExperiences(prevExp);
      setEntries(prevEntries);
      toast.error("Couldn't save your changes. Please try again.");
    }
  };

  const handleAdd = (created: ExperiencesType) =>
    persistExperiences([created, ...experiences], "Experience added.");

  const handleUpdate = (updated: ExperiencesType) =>
    persistExperiences(
      experiences.map((e) => (e.id === updated.id ? updated : e)),
      "Experience updated.",
    );

  const handleDelete = (id: string) =>
    persistExperiences(
      experiences.filter((e) => e.id !== id),
      "Experience deleted.",
    );

  const rawById = useMemo(
    () => new Map(experiences.map((e) => [e.id, e])),
    [experiences],
  );
  const query = search.trim().toLowerCase();
  const onlyCurrent = status === "current";
  const filtered = !!query || onlyCurrent;
  const visibleEntries = useMemo(
    () => entries.filter((e) => matchesFilter(e, query, onlyCurrent)),
    [entries, query, onlyCurrent],
  );

  return (
    <section
      id="experience-list"
      aria-labelledby={headingId}
      className="flex w-full min-w-0 scroll-mt-20 flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} className="text-xl font-semibold">
          Roles & milestones
        </h2>

        <div className="flex items-center gap-3">
          {entries.length > 0 && (
            <p role="status" className="text-sm text-muted-foreground">
              Showing{" "}
              <span className="font-semibold text-foreground">
                {visibleEntries.length}
              </span>{" "}
              {filtered ? `of ${entries.length} ` : ""}
              {visibleEntries.length === 1 ? "role" : "roles"}
            </p>
          )}
          {isOwner && (
            <>
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <PlusIcon className="size-4" aria-hidden />
                Add experience
              </Button>
              <SingleExperienceEditorDialog
                title="Add experience"
                open={addOpen}
                onOpenChange={setAddOpen}
                experience={{
                  id: crypto.randomUUID(),
                  title: "",
                  company: "",
                  description: "",
                  bannerImg: "",
                  dateFrom: "",
                  dateTo: "",
                  skills: [],
                  createdAt: new Date(),
                  updatedAt: new Date(),
                }}
                onSave={(created) => handleAdd(created as ExperiencesType)}
              />
            </>
          )}
        </div>
      </div>

      {/* Filter card */}
      <div className="flex flex-col gap-3 rounded-lg bg-card p-3 sm:flex-row sm:items-center sm:p-4">
        <div className="relative flex h-10 min-w-0 flex-1 items-center rounded-full border border-input transition-colors focus-within:border-foreground hover:bg-accent focus-within:hover:bg-transparent">
          <SearchIcon
            aria-hidden
            className="pointer-events-none ml-3.5 size-4 shrink-0 text-muted-foreground"
          />
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            placeholder="Search roles, companies, or skills"
            aria-label="Search experiences"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && search) {
                e.preventDefault();
                setSearch("");
              }
            }}
            className="h-full min-w-0 flex-1 cursor-text bg-transparent px-3 text-sm font-medium outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearch("");
                inputRef.current?.focus();
              }}
              className="mr-1.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <XIcon className="size-4" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter by status"
          className="flex shrink-0 items-center gap-1 self-start rounded-full border bg-background p-0.5 sm:self-auto"
        >
          {(
            [
              { key: null, label: "All roles" },
              { key: "current", label: "Current" },
            ] as const
          ).map((tab) => {
            const active = status === tab.key;
            return (
              <button
                key={tab.label}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(tab.key)}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {visibleEntries.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={SearchXIcon}
            title="No matching roles"
            description="Try another keyword, company, or clear the status filter."
            action={
              <Button variant="outline" size="sm" onClick={reset}>
                Clear filters
              </Button>
            }
            className="rounded-lg bg-card"
          />
        ) : (
          <EmptyState
            icon={BriefcaseBusinessIcon}
            title="No experience added yet"
            description="Roles and milestones will show up here."
            className="rounded-lg bg-card"
          />
        )
      ) : (
        <div className="flex flex-col gap-4">
          {visibleEntries.map((entry, idx) => (
            <ExperienceCard
              key={entry.id}
              entry={entry}
              rawExperience={
                rawById.get(entry.id) ?? {
                  id: entry.id,
                  title: entry.title,
                  company: entry.company ?? undefined,
                  description: entry.description,
                  bannerImg: entry.bannerImg,
                  dateFrom: entry.dateFrom,
                  dateTo: entry.dateTo,
                  skills: entry.skills,
                  createdAt: entry.createdAt,
                  updatedAt: entry.updatedAt,
                }
              }
              isLast={idx === visibleEntries.length - 1}
              isOwner={isOwner}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}
