import { Skeleton } from "@/components/ui/skeleton";
import {
  CardSkeleton,
  PageSkeleton,
  TextLinesSkeleton,
} from "@/components/shared/skeletons";

/** Privacy: one article card with a summary row and text sections. */
export default function PrivacyLoading() {
  return (
    <PageSkeleton className="px-4 pt-[calc(53px+1.5rem)] pb-16 md:px-4 lg:px-4">
      <div className="mx-auto max-w-3xl">
        <CardSkeleton className="space-y-6 p-5 sm:p-8">
          <div className="space-y-3">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-80 max-w-full" />
            <Skeleton className="h-4 w-64 max-w-full" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 w-full rounded-lg" />
            ))}
          </div>
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-3 border-t pt-6">
              <Skeleton className="h-6 w-48" />
              <TextLinesSkeleton lines={3} />
            </div>
          ))}
        </CardSkeleton>
      </div>
    </PageSkeleton>
  );
}
