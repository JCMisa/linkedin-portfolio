import { CertificateCardSkeleton } from "@/features/certificates/components/CertificateCardSkeleton";
import { PageSkeleton, SidebarSkeleton } from "@/components/shared/skeletons";

/** Sidebar on the left, certificate grid on the right. */
export default function CertificatesLoading() {
  return (
    <PageSkeleton>
      <div className="relative mx-auto flex max-w-7xl flex-col gap-6 lg:flex-row">
        <SidebarSkeleton restClassName="hidden lg:flex" />
        <div className="@container w-full min-w-0">
          <div className="grid gap-4 @3xl:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <CertificateCardSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    </PageSkeleton>
  );
}
