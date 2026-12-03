import { ActivitySkeleton } from "@/features/admin/components/Activity";

/** Inside the admin frame: the activity list is loading. */
export default function AdminActivityLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <ActivitySkeleton />
    </div>
  );
}
