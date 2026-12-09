import { Skeleton } from "@/components/ui/skeleton";
import {
  CardSkeleton,
  PageSkeleton,
  SectionCardSkeleton,
  SidebarSkeleton,
} from "@/components/shared/skeletons";
import {
  LatestProjectsSkeleton,
  ProfileAnalyticsSkeleton,
} from "@/features/profile/components/ProfileSkeletons";

/** Profile: intro card, stats/about/services sections, sidebar. */
export default function ProfileLoading() {
  return (
    <PageSkeleton>
      <div className="relative mx-auto flex max-w-7xl flex-col gap-6 xl:flex-row">
        <div className="flex w-full min-w-0 flex-col gap-2 py-5 lg:py-0">
          {/* intro card: cover, overlapping avatar, name, headline, action row */}
          <CardSkeleton>
            <Skeleton className="h-32 w-full rounded-none sm:h-44 lg:h-52" />
            <div className="px-4 pb-5 sm:px-6 sm:pb-6">
              <Skeleton className="-mt-12 size-24 rounded-full border-4 border-card sm:-mt-18 sm:size-36 lg:-mt-20 lg:size-40" />
              <div className="mt-3 flex flex-col justify-between gap-4 lg:flex-row">
                <div className="min-w-0 flex-1 space-y-2.5">
                  <Skeleton className="h-7 w-56" />
                  <Skeleton className="h-5 w-32 rounded-full" />
                  <Skeleton className="h-4 w-full max-w-md" />
                  <Skeleton className="h-3.5 w-52" />
                  <Skeleton className="h-3.5 w-32" />
                </div>
                <div className="w-full shrink-0 space-y-2 lg:w-56">
                  <div className="flex items-center gap-2">
                    <Skeleton className="size-6 shrink-0 rounded-sm" />
                    <Skeleton className="h-4 w-44" />
                  </div>
                  <div className="flex items-center gap-2">
                    <Skeleton className="size-6 shrink-0 rounded-sm" />
                    <Skeleton className="h-4 w-48" />
                  </div>
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <Skeleton className="h-8 w-24 rounded-full" />
                <Skeleton className="h-8 w-24 rounded-full" />
              </div>
            </div>
          </CardSkeleton>

          <ProfileAnalyticsSkeleton />

          {/* About skeleton */}
          <SectionCardSkeleton lines={4} />

          {/* Services skeleton */}
          <CardSkeleton className="p-4 sm:p-6">
            <Skeleton className="h-6 w-24" />
            <div className="mt-4 flex flex-wrap gap-2">
              {[24, 32, 28, 36, 20].map((w, i) => (
                <Skeleton
                  key={i}
                  className="h-7 rounded-full"
                  style={{ width: `${w * 4}px` }}
                />
              ))}
            </div>
          </CardSkeleton>

          <LatestProjectsSkeleton className="hidden sm:block" />

          {/* Skills skeleton */}
          <CardSkeleton>
            <div className="p-4 sm:p-6">
              <Skeleton className="h-6 w-20" />
              <div className="mt-3 divide-y divide-border">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="space-y-2 py-3.5 first:pt-2 last:pb-0"
                  >
                    <Skeleton className="h-4 w-36" />
                    <div className="flex flex-wrap gap-1.5">
                      {[1, 2, 3, 4].map((j) => (
                        <Skeleton key={j} className="h-6 w-20 rounded-md" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-border px-4 py-3">
              <Skeleton className="mx-auto h-4 w-32" />
            </div>
          </CardSkeleton>
        </div>

        <SidebarSkeleton
          className="lg:w-full xl:w-[320px]"
          top={
            <CardSkeleton>
              <Skeleton className="h-20 w-full rounded-none" />
              <div className="space-y-3 p-4">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-48" />
              </div>
            </CardSkeleton>
          }
        />
      </div>
    </PageSkeleton>
  );
}
