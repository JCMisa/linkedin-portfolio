import { PostDetailSkeleton } from "@/features/admin/components/PostDetail";

/** Inside the admin frame: one post's numbers are loading. */
export default function AdminPostLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <PostDetailSkeleton />
    </div>
  );
}
