import { Skeleton } from "@/components/ui/skeleton";
import { CardSkeleton, TextLinesSkeleton } from "@/components/shared/skeletons";

/** One /projects card: title, two description lines, image, buttons. */
export function ProjectGridCardSkeleton() {
  return (
    <CardSkeleton className="space-y-4 p-6">
      <Skeleton className="h-5 w-1/2" />
      <TextLinesSkeleton lines={2} />
      <Skeleton className="h-60 w-full" />
      <div className="flex gap-2">
        <Skeleton className="h-9 flex-1 rounded-full" />
        <Skeleton className="h-9 flex-1 rounded-full" />
        <Skeleton className="h-9 flex-1 rounded-full" />
      </div>
    </CardSkeleton>
  );
}

/** /projects main column: the search card and the first project cards. */
export default function ProjectsGridSkeleton() {
  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <CardSkeleton className="space-y-3 px-4 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <Skeleton className="size-12 shrink-0 rounded-full" />
          <Skeleton className="h-12 w-full rounded-full" />
        </div>
        <div className="flex gap-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-9 flex-1" />
          ))}
        </div>
      </CardSkeleton>
      <ProjectGridCardSkeleton />
      <ProjectGridCardSkeleton />
    </div>
  );
}
