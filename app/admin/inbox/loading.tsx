import { InboxSkeleton } from "@/features/admin/components/Inbox";

/** Inside the admin frame: the inbox is loading. */
export default function AdminInboxLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <InboxSkeleton />
    </div>
  );
}
