import { Skeleton } from "@/components/ui/skeleton";
import {
  CardSkeleton,
  FooterSkeleton,
  PageSkeleton,
  ProfileCardSkeleton,
  SidebarListSkeleton,
  TextLinesSkeleton,
} from "@/components/shared/skeletons";

/** A project: author rail, the post with its comments, details rail. */
export default function ProjectLoading() {
  return (
    <PageSkeleton className="px-4 py-14 md:px-10 lg:px-6 lg:py-18 xl:px-16">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 py-3 lg:flex-row lg:gap-4 lg:py-0 xl:gap-6">
        <div className="hidden w-60 shrink-0 lg:block">
          <ProfileCardSkeleton />
        </div>

        <div className="w-full min-w-0 lg:max-w-160">
          <CardSkeleton className="space-y-3 px-3 py-2">
            <div className="flex gap-2">
              <Skeleton className="size-12 shrink-0 rounded-full" />
              <TextLinesSkeleton lines={2} />
            </div>
            <Skeleton className="h-4 w-1/2" />
            <TextLinesSkeleton lines={4} />
            <div className="-mx-3">
              <Skeleton className="aspect-video w-full rounded-none" />
            </div>
            {/* react, comment, share */}
            <div className="flex justify-around border-t pt-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-5 w-16" />
              ))}
            </div>
            <div className="space-y-4 pt-1 pb-3">
              {[1, 2].map((i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="size-10 shrink-0 rounded-full" />
                  <TextLinesSkeleton lines={2} />
                </div>
              ))}
            </div>
          </CardSkeleton>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-2 lg:w-70 xl:w-80">
          {/* About this project */}
          <CardSkeleton className="space-y-4 p-4 sm:p-6">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-9 w-full rounded-full" />
            <Skeleton className="h-9 w-full rounded-full" />
            <TextLinesSkeleton lines={2} />
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-6 w-16 rounded-md" />
              ))}
            </div>
          </CardSkeleton>
          {/* Engagement */}
          <CardSkeleton className="space-y-4 p-4 sm:p-6">
            <Skeleton className="h-5 w-28" />
            <div className="flex justify-around">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 w-14" />
              ))}
            </div>
            <TextLinesSkeleton lines={3} />
          </CardSkeleton>
          <div className="hidden flex-col gap-4 lg:flex">
            <SidebarListSkeleton rows={4} />
            <FooterSkeleton />
          </div>
        </div>
      </div>
    </PageSkeleton>
  );
}
