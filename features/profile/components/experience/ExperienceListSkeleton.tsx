import { CardSkeleton, TextLinesSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton for the /experiences filter bar and entry cards. */
export function ExperienceListSkeleton() {
  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <Skeleton className="h-7 w-40" />
      <CardSkeleton className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:p-4">
        <Skeleton className="h-10 w-full rounded-full" />
        <Skeleton className="h-8 w-36 shrink-0 rounded-full" />
      </CardSkeleton>
      {[1, 2, 3].map((i) => (
        <CardSkeleton key={i} className="space-y-3 p-4 sm:p-6">
          <div className="flex items-start gap-3">
            <Skeleton className="size-11 shrink-0 rounded-md" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3.5 w-44" />
            </div>
          </div>
          <TextLinesSkeleton lines={2} className="sm:pl-14" />
        </CardSkeleton>
      ))}
    </div>
  );
}
