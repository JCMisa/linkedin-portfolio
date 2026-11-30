import { Skeleton } from "@/components/ui/skeleton";
import { CardSkeleton, PageSkeleton } from "@/components/shared/skeletons";

/** Resume viewer: header card with download button, then the PDF. */
export default function ResumeLoading() {
  return (
    <PageSkeleton className="flex min-h-dvh flex-col px-4 pt-16 pb-4 md:px-10 lg:px-16">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3">
        <CardSkeleton className="flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
          <Skeleton className="h-9 w-36 rounded-full" />
        </CardSkeleton>
        <Skeleton className="h-[calc(100dvh-13rem)] min-h-[480px] w-full rounded-lg" />
      </div>
    </PageSkeleton>
  );
}
