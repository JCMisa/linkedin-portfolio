import { OverviewSkeleton } from "@/features/admin/components/AdminFrame";

/** Inside the admin frame: the Overview numbers are loading. */
export default function AdminLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <OverviewSkeleton />
    </div>
  );
}
