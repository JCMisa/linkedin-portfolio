import { Skeleton } from "@/components/ui/skeleton";
import { CardSkeleton, TextLinesSkeleton } from "@/components/shared/skeletons";
import { cn } from "@/lib/utils";

/** Mirrors ProfileAnalytics: title, subtitle, and three metric tiles. */
export function ProfileAnalyticsSkeleton() {
  return (
    <CardSkeleton className="p-4 sm:p-6">
      <Skeleton className="h-6 w-32" />
      <Skeleton className="mt-2 h-4 w-64 max-w-full" />
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-start gap-2.5">
            <Skeleton className="size-8 shrink-0 rounded-md" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-full" />
            </div>
          </div>
        ))}
      </div>
    </CardSkeleton>
  );
}

/** Mirrors LatestProjects (hidden below sm, like the real card). */
export function LatestProjectsSkeleton({ className }: { className?: string }) {
  return (
    <CardSkeleton className={cn("space-y-4 p-4 sm:p-6", className)}>
      <Skeleton className="h-5 w-36" />
      <div className="grid gap-3 sm:grid-cols-2">
        {[1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="aspect-video w-full" />
            <TextLinesSkeleton lines={2} />
          </div>
        ))}
      </div>
    </CardSkeleton>
  );
}
