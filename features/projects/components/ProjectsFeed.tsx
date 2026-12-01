"use client";

import { useCurrentUser } from "@/features/users/hooks";

import { Separator } from "@/components/ui/separator";
import type { PersonalInfoType } from "@/db/schema";
import { useDebounce } from "@/hooks/use-debounce";
import { useProjectsFeed } from "../hooks";
import { useProjectFilters } from "../use-project-filters";
import type { OptimizedProject } from "../types";
import { ProjectFormDialog } from "./admin-dialogs";
import ProjectSearchFilter from "./ProjectSearchFilter";
import ProjectsFeedList from "./ProjectsFeedList";
import { PROJECT_CATEGORY_LABELS } from "../constants";

export default function ProjectsFeed({
  initialPage,
  personalInfo,
}: {
  initialPage: { items: OptimizedProject[]; nextCursor: string | null };
  personalInfo: PersonalInfoType;
}) {
  const { isAdmin } = useCurrentUser();
  const { search, setSearch, category, setCategory, reset } =
    useProjectFilters();
  const debouncedSearch = useDebounce(search, 300);
  const query = debouncedSearch.trim();

  const feed = useProjectsFeed({ q: query, category }, initialPage);
  const projects = feed.data?.pages.flatMap((page) => page.items) ?? [];
  const filtered = !!query || !!category;
  const categoryLabel = category ? PROJECT_CATEGORY_LABELS[category] : null;

  return (
    <div className="flex flex-col items-center gap-4">
      <ProjectSearchFilter
        search={search}
        setSearch={setSearch}
        category={category}
        setCategory={setCategory}
        personalInfo={personalInfo}
      />

      <div className="flex w-full items-center gap-2">
        <Separator className={isAdmin ? "w-[93%]! sm:w-[95%]!" : "w-full"} />
        {isAdmin && <ProjectFormDialog />}
      </div>

      {filtered && (
        <div
          role="status"
          className="flex w-full items-center justify-between gap-3 px-1 text-sm"
        >
          <p className="min-w-0 truncate text-muted-foreground">
            {query ? (
              <>
                Results for{" "}
                <span className="font-semibold text-foreground">“{query}”</span>
              </>
            ) : (
              "Showing"
            )}
            {categoryLabel && (
              <>
                {query ? " in " : " "}
                <span className="font-semibold text-foreground">
                  {categoryLabel}
                </span>
              </>
            )}
          </p>
          <button
            type="button"
            onClick={reset}
            className="shrink-0 cursor-pointer rounded-sm font-semibold text-primary hover:underline"
          >
            Clear
          </button>
        </div>
      )}

      <ProjectsFeedList
        projects={projects}
        isLoading={feed.isPending}
        isUpdating={feed.isPlaceholderData && feed.isFetching}
        isFetchingMore={feed.isFetchingNextPage}
        hasMore={!!feed.hasNextPage}
        loadMore={() => {
          if (!feed.isFetchingNextPage) feed.fetchNextPage();
        }}
        filtered={filtered}
        onClearFilters={reset}
        personalInfo={personalInfo}
      />
    </div>
  );
}
