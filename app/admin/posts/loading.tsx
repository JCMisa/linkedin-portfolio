import { PostsSkeleton } from "@/features/admin/components/PostsTable";

/** Inside the admin frame: the posts' numbers are loading. */
export default function AdminPostsLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <PostsSkeleton />
    </div>
  );
}
