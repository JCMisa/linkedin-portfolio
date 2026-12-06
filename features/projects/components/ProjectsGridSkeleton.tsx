import { Skeleton } from "@/components/ui/skeleton";
import { CardSkeleton, TextLinesSkeleton } from "@/components/shared/skeletons";

/** One redesigned /projects card: 16:9 image, pill, title, lines, tech, buttons. */
export function ProjectGridCardSkeleton() {
  return (
    <CardSkeleton className="flex flex-col">
      <Skeleton className="aspect-video w-full rounded-none" />
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <Skeleton className="h-5 w-28 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-5 w-2/3" />
          <TextLinesSkeleton lines={2} />
        </div>
        <div className="flex gap-1.5">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
        <div className="mt-auto flex gap-2 border-t pt-3">
          <Skeleton className="h-8 flex-1 rounded-full" />
          <Skeleton className="h-8 flex-1 rounded-full" />
          <Skeleton className="h-8 flex-1 rounded-full" />
        </div>
      </div>
    </CardSkeleton>
  );
}

/** /projects list section: heading, search + category bar, and 3-column grid. */
export default function ProjectsGridSkeleton() {
  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <Skeleton className="h-7 w-32" />
      <CardSkeleton className="space-y-3 px-4 pt-3 pb-2">
        <Skeleton className="h-12 w-full rounded-full" />
        <div className="flex gap-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10 flex-1" />
          ))}
        </div>
      </CardSkeleton>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ProjectGridCardSkeleton />
        <ProjectGridCardSkeleton />
        <ProjectGridCardSkeleton />
      </div>
    </div>
  );
}
