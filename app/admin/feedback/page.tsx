import type { Metadata } from "next";
import { parseFeedbackTab } from "@/features/admin/constants";
import { assertOwner } from "@/features/admin/guard";
import { getFeedbackForReview } from "@/features/admin/queries";
import {
  FeedbackReviewList,
  FeedbackTabs,
} from "@/features/admin/components/FeedbackReview";

export const metadata: Metadata = {
  title: "Feedback review",
  robots: { index: false, follow: false },
};

export default async function AdminFeedbackPage({
  searchParams,
}: PageProps<"/admin/feedback">) {
  // Its own check: the layout's runs in parallel and can't protect this data
  await assertOwner();
  const status = parseFeedbackTab((await searchParams).status);
  const { rows, counts } = await getFeedbackForReview(status);

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Feedback</h1>
        <p className="text-sm text-muted-foreground">
          Approved feedback appears in the feedback section of your profile.
          Edits by the author send it back to pending.
        </p>
      </div>
      <FeedbackTabs active={status} counts={counts} />
      <FeedbackReviewList status={status} rows={rows} />
    </>
  );
}
