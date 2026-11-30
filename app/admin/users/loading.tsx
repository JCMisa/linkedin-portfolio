import { UsersSkeleton } from "@/features/admin/components/Members";

/** Inside the admin frame: the member list is loading. */
export default function AdminUsersLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <UsersSkeleton />
    </div>
  );
}
