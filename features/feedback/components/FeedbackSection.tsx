import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { MessageSquareQuoteIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { getApprovedFeedback } from "../queries";
import { LeaveFeedbackButton } from "./LeaveFeedbackButton";
import { StarRatingDisplay } from "./StarRatingDisplay";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Approved visitor feedback. The list is cached (tag "feedback"), so it is
 * part of the prerendered profile; approving or editing refreshes it.
 */
export default async function FeedbackSection() {
  const feedback = await getApprovedFeedback();
  const average =
    feedback.length > 0
      ? feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length
      : null;

  return (
    <section
      id="feedback"
      aria-labelledby="feedback-heading"
      className="flex w-full scroll-mt-20 flex-col rounded-lg bg-card p-2.5 px-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="feedback-heading" className="text-xl font-semibold">
            Feedback
          </h2>
          {average !== null && (
            <p className="mt-0.5 flex items-center gap-2 text-sm text-muted-foreground">
              <StarRatingDisplay rating={Math.round(average)} />
              {average.toFixed(1)} from {feedback.length}{" "}
              {feedback.length === 1 ? "visitor" : "visitors"}
            </p>
          )}
        </div>
        <LeaveFeedbackButton />
      </div>

      <div className="mt-5 w-full">
        {feedback.length > 0 ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {feedback.map((item) => (
              <li key={item.id}>
                <article className="flex h-full flex-col gap-3 rounded-lg border p-4">
                  <div className="flex items-center gap-3">
                    <PersonAvatar name={item.name} src={item.image} />
                    <div className="min-w-0">
                      <p
                        translate="no"
                        className="truncate text-sm font-semibold"
                      >
                        {item.name}
                      </p>
                      {item.headline && (
                        <p className="truncate text-xs text-muted-foreground">
                          {item.headline}
                        </p>
                      )}
                    </div>
                  </div>
                  <StarRatingDisplay rating={item.rating} />
                  <p
                    translate="no"
                    className="line-clamp-6 text-sm whitespace-pre-line text-muted-foreground"
                  >
                    {item.message}
                  </p>
                  {item.reviewedAt && (
                    <p className="mt-auto text-xs text-muted-foreground">
                      {dateFormat.format(item.reviewedAt)}
                    </p>
                  )}
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            size="compact"
            icon={MessageSquareQuoteIcon}
            title="No feedback yet"
            description="Be the first to share what you think."
          />
        )}
      </div>
    </section>
  );
}
