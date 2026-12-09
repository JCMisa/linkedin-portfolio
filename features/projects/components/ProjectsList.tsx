"use client";

import { useId } from "react";
import { FolderOpenIcon, SearchXIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListEnd } from "@/components/shared/ListEnd";
import { Button } from "@/components/ui/button";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { PROJECT_CATEGORY_LABELS } from "../constants";
import { useProjectGrid } from "../hooks";
import { useProjectFilters } from "../use-project-filters";
import ProjectGridCard from "./ProjectGridCard";
import { ProjectGridCardSkeleton } from "./ProjectsGridSkeleton";
import ProjectSearchFilter from "./ProjectSearchFilter";

/**
 * The /projects list: search and category filters (kept in the URL), then
 * project cards in a responsive grid that loads in batches as the page scrolls.
 */
export default function ProjectsList() {
  const headingId = useId();
  const { search, setSearch, category, setCategory, reset } =
    useProjectFilters();
  const query = useDebounce(search, 300).trim();

  const grid = useProjectGrid({ q: query, category }, 6);
  const pages = grid.data?.pages ?? [];
  const projects = pages.flatMap((page) => page.items);
  const total = pages[0]?.total ?? projects.length;
  const isUpdating = grid.isPlaceholderData && grid.isFetching;
  const filtered = !!query || !!category;
  const categoryLabel = category ? PROJECT_CATEGORY_LABELS[category] : null;

  return (
    <section
      id="projects-list"
      aria-labelledby={headingId}
      className="flex w-full min-w-0 scroll-mt-20 flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={headingId} className="text-xl font-semibold">
          All projects
        </h2>
        {grid.data && projects.length > 0 && (
          <div
            role="status"
            className="flex min-w-0 items-center gap-3 text-sm"
          >
            <p className="min-w-0 truncate text-muted-foreground">
              Showing{" "}
              <span className="font-semibold text-foreground">
                {total.toLocaleString()}
              </span>{" "}
              {total === 1 ? "project" : "projects"}
              {query && (
                <>
                  {" "}
                  for{" "}
                  <span className="font-semibold text-foreground">
                    “{query}”
                  </span>
                </>
              )}
              {categoryLabel && (
                <>
                  {" "}
                  in{" "}
                  <span className="font-semibold text-foreground">
                    {categoryLabel}
                  </span>
                </>
              )}
            </p>
            {filtered && (
              <button
                type="button"
                onClick={reset}
                className="shrink-0 cursor-pointer rounded-sm font-semibold text-primary hover:underline"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      <ProjectSearchFilter
        search={search}
        setSearch={setSearch}
        category={category}
        setCategory={setCategory}
      />

      {projects.length === 0 ? (
        grid.isPending || isUpdating ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <ProjectGridCardSkeleton />
            <ProjectGridCardSkeleton />
            <ProjectGridCardSkeleton />
          </div>
        ) : grid.isError ? (
          <EmptyState
            icon={FolderOpenIcon}
            title="Couldn't load projects"
            description="Check your connection and try again."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => grid.refetch()}
              >
                Try again
              </Button>
            }
            className="rounded-lg bg-card"
          />
        ) : filtered ? (
          <EmptyState
            icon={SearchXIcon}
            title="No matching projects"
            description="Try another word, a technology like “React”, or a different category."
            action={
              <Button variant="outline" size="sm" onClick={reset}>
                Clear search and filters
              </Button>
            }
            className="rounded-lg bg-card"
          />
        ) : (
          <EmptyState
            icon={FolderOpenIcon}
            title="No projects yet"
            description="New projects will show up here once they're posted."
            className="rounded-lg bg-card"
          />
        )
      ) : (
        <>
          <div
            aria-busy={isUpdating}
            className={cn(
              "grid grid-cols-1 gap-4 transition-opacity md:grid-cols-2 xl:grid-cols-3",
              isUpdating && "pointer-events-none opacity-60",
            )}
          >
            {projects.map((project, i) => (
              <ProjectGridCard
                key={project.id}
                project={project}
                isFirst={i === 0}
              />
            ))}
          </div>
          <ListEnd
            query={grid}
            itemCount={projects.length}
            noun="projects"
            showEnd={pages.length > 1}
            paused={isUpdating}
          />
        </>
      )}
    </section>
  );
}
