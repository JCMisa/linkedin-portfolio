import { Skeleton } from "@/components/ui/skeleton";
import { CardSkeleton, PageSkeleton } from "@/components/shared/skeletons";

/** Hero, then the message column and the assistant/contact column. */
export default function ContactLoading() {
  return (
    <PageSkeleton>
      <div className="mx-auto flex max-w-7xl flex-col gap-4">
        <CardSkeleton className="flex items-center gap-5 p-6">
          <Skeleton className="size-20 shrink-0 rounded-full" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-4 w-36 rounded-full" />
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-4 w-full max-w-lg" />
          </div>
        </CardSkeleton>

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-7 xl:col-span-8">
            <CardSkeleton className="space-y-5 p-6">
              <Skeleton className="h-6 w-40" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
              <div className="flex gap-2">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-7 w-24 rounded-full" />
                ))}
              </div>
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-10 w-full rounded-full" />
            </CardSkeleton>
            <CardSkeleton className="space-y-4 p-6">
              <Skeleton className="h-5 w-36" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            </CardSkeleton>
          </div>
          <div className="flex flex-col gap-4 lg:col-span-5 xl:col-span-4">
            <Skeleton className="h-[30rem] w-full rounded-lg" />
            <Skeleton className="h-80 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </PageSkeleton>
  );
}
