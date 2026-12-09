import { CardSkeleton, TextLinesSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/** One redesigned /certificates card: 16:9 image, pill + date, title, lines, button. */
export const CertificateCardSkeleton = () => (
  <CardSkeleton className="flex flex-col">
    <Skeleton className="aspect-video w-full rounded-none" />
    <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-5 w-4/5" />
        <TextLinesSkeleton lines={2} />
      </div>
      <div className="mt-auto border-t pt-3">
        <Skeleton className="h-8 w-full rounded-full" />
      </div>
    </div>
  </CardSkeleton>
);

/** /certificates list section: heading, filter bar, and 3-column grid. */
export function CertificatesGridSkeleton() {
  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <Skeleton className="h-7 w-40" />
      <CardSkeleton className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:p-4">
        <Skeleton className="h-10 w-full rounded-full" />
        <Skeleton className="h-8 w-44 shrink-0 rounded-full" />
      </CardSkeleton>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <CertificateCardSkeleton />
        <CertificateCardSkeleton />
        <CertificateCardSkeleton />
      </div>
    </div>
  );
}
