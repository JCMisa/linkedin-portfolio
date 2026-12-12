import { CardSkeleton, PageSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { CertificatesGridSkeleton } from "@/features/certificates/components/CertificateCardSkeleton";

/** Certificates dashboard: header, 4 KPI tiles, 2 chart cards, and grid. */
export default function CertificatesLoading() {
  return (
    <PageSkeleton>
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <CardSkeleton key={i} className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="size-8 rounded-md" />
              </div>
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-28" />
            </CardSkeleton>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }, (_, i) => (
            <CardSkeleton key={i} className="space-y-4 p-4 sm:p-6">
              <div className="space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-56" />
              </div>
              <Skeleton className="h-[250px] w-full" />
            </CardSkeleton>
          ))}
        </div>

        <CertificatesGridSkeleton />
      </div>
    </PageSkeleton>
  );
}
