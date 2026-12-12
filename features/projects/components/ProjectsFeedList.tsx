import type { ComponentProps } from "react";
import { ListEnd } from "@/components/shared/ListEnd";
import ProjectPostCard from "./ProjectPostCard";
import ProjectCardSkeleton from "./ProjectCardSkeleton";
import { Button } from "@/components/ui/button";
import { PersonalInfoType } from "@/db/schema";
import { OptimizedProject } from "@/features/projects/types";
import { EmptyState } from "@/components/shared/EmptyState";
import { FolderOpenIcon, SearchXIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ProjectsFeedList = ({
  projects,
  isLoading,
  isUpdating,
  query,
  showEnd,
  filtered,
  onClearFilters,
  personalInfo,
}: {
  projects: OptimizedProject[];
  /** First load, nothing to show yet. */
  isLoading: boolean;
  /** Filters changed; the old results stay (dimmed) until the new ones land. */
  isUpdating: boolean;
  /** The infinite query; its next batches load as the user scrolls. */
  query: ComponentProps<typeof ListEnd>["query"];
  /** Show "You're all caught up" at the end (not for one short batch). */
  showEnd: boolean;
  /** A search or category is active (changes the empty state). */
  filtered: boolean;
  onClearFilters: () => void;
  personalInfo: PersonalInfoType;
}) => {
  if (projects.length === 0) {
    return (
      <div className="flex w-full flex-col items-center gap-2">
        {isLoading || isUpdating ? (
          [1, 2, 3].map((id) => <ProjectCardSkeleton key={id} />)
        ) : filtered ? (
          <EmptyState
            icon={SearchXIcon}
            title="No matching projects"
            description="Try another word, a technology like “React”, or a different category."
            action={
              <Button variant="outline" size="sm" onClick={onClearFilters}>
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
        )}
      </div>
    );
  }

  return (
    <div
      aria-busy={isUpdating}
      className={cn(
        "flex w-full flex-col items-center gap-2 transition-opacity",
        isUpdating && "pointer-events-none opacity-60",
      )}
    >
      {projects.map((project, i) => (
        <ProjectPostCard
          key={project.id}
          project={project}
          personalInfo={personalInfo}
          isFirst={i === 0}
        />
      ))}
      <ListEnd
        query={query}
        itemCount={projects.length}
        noun="projects"
        showEnd={showEnd}
        paused={isUpdating}
      />
    </div>
  );
};

export default ProjectsFeedList;
