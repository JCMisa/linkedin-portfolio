import { MemberProfileSkeleton } from "@/features/admin/components/MemberProfile";

/** Inside the admin frame: one member's profile and activity are loading. */
export default function AdminMemberLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <MemberProfileSkeleton />
    </div>
  );
}
