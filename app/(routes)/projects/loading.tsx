import { CardSkeleton, PageSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import ProjectsGridSkeleton from "@/features/projects/components/ProjectsGridSkeleton";
import { cn } from "@/lib/utils";

/** Projects dashboard: header, 5 KPI tiles, 2 chart panels, and card grid. */
export default function ProjectsLoading() {
  return (
    <PageSkeleton>
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <CardSkeleton
              key={i}
              className={cn(
                "space-y-3 p-4",
                i === 4 && "col-span-2 sm:col-span-1",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="size-8 rounded-md" />
              </div>
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-28" />
            </CardSkeleton>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <CardSkeleton className="space-y-4 p-4 sm:p-6">
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-56" />
            </div>
            <Skeleton className="h-[220px] w-full" />
          </CardSkeleton>
          <CardSkeleton className="space-y-4 p-4 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-4 w-52" />
              </div>
              <Skeleton className="h-7 w-40 rounded-full" />
            </div>
            <div className="space-y-3">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="flex justify-between">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-8" />
                  </div>
                  <Skeleton className="h-2 w-full rounded-full" />
                </div>
              ))}
            </div>
          </CardSkeleton>
        </div>

        <ProjectsGridSkeleton />
      </div>
    </PageSkeleton>
  );
}
