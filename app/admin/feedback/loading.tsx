import { FeedbackReviewSkeleton } from "@/features/admin/components/FeedbackReview";

/** Inside the admin frame: the review list is loading. */
export default function AdminFeedbackLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <FeedbackReviewSkeleton />
    </div>
  );
}
