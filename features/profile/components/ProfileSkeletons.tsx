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

/** Mirrors FeaturedProjects: horizontal card strip across all widths. */
export function FeaturedProjectsSkeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <CardSkeleton className={cn("space-y-4 p-4 sm:p-6", className)}>
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-4 w-14" />
      </div>
      <div className="flex gap-3 overflow-hidden">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="w-[85%] shrink-0 space-y-3 rounded-lg border border-border p-4 sm:w-80"
          >
            <Skeleton className="aspect-video w-full" />
            <TextLinesSkeleton lines={2} />
          </div>
        ))}
      </div>
    </CardSkeleton>
  );
}
