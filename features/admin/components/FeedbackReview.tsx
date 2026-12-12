import type { ReactNode } from "react";
import {
  CheckCircle2Icon,
  EyeOffIcon,
  InboxIcon,
  MessageSquareQuoteIcon,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { StarRatingDisplay } from "@/features/feedback/components/StarRatingDisplay";
import type { FeedbackStatus } from "@/features/feedback/constants";
import { formatShortDate } from "@/lib/time";
import { ADMIN_TIME_ZONE, FEEDBACK_TABS } from "../constants";
import type { ReviewFeedbackRow } from "../queries";
import { AdminTabs } from "./AdminTabs";
import { FeedbackReviewActions } from "./FeedbackReviewActions";

const EMPTY: Record<
  FeedbackStatus,
  { icon: typeof InboxIcon; title: string; description: string }
> = {
  pending: {
    icon: CheckCircle2Icon,
    title: "Nothing to review",
    description: "New feedback from visitors will wait here for you.",
  },
  approved: {
    icon: MessageSquareQuoteIcon,
    title: "Nothing published yet",
    description: "Approved feedback shows on your profile and here.",
  },
  rejected: {
    icon: EyeOffIcon,
    title: "No rejected feedback",
    description: "Entries you reject or unpublish are kept here.",
  },
};

/** Pending / Published / Rejected, as links with counts. */
export function FeedbackTabs({
  active,
  counts,
}: {
  active: FeedbackStatus;
  counts: Record<FeedbackStatus, number>;
}) {
  return (
    <AdminTabs
      ariaLabel="Feedback status"
      dragScroll
      items={FEEDBACK_TABS.map(({ status, label }) => ({
        key: status,
        label,
        href:
          status === "pending"
            ? "/admin/feedback"
            : `/admin/feedback?status=${status}`,
        current: status === active,
        count: counts[status],
      }))}
    />
  );
}

function ReviewCard({ row }: { row: ReviewFeedbackRow }) {
  const edited = row.updatedAt.getTime() - row.createdAt.getTime() > 60_000;
  const when =
    row.status === "pending" || !row.reviewedAt
      ? `${edited ? "Edited" : "Sent"} ${formatShortDate(row.updatedAt, ADMIN_TIME_ZONE)}`
      : `${row.status === "approved" ? "Published" : "Rejected"} ${formatShortDate(row.reviewedAt, ADMIN_TIME_ZONE)}`;

  return (
    <article className="flex min-w-0 flex-col gap-4 rounded-lg bg-card p-4 sm:p-5">
      <header className="flex items-start gap-3">
        <PersonAvatar name={row.name} src={row.image} className="size-12" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold">{row.name}</h2>
          {row.headline && (
            <p className="truncate text-xs text-muted-foreground">
              {row.headline}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <StarRatingDisplay rating={row.rating} />
            <span className="text-xs text-muted-foreground">{when}</span>
          </div>
        </div>
      </header>
      <p className="text-sm leading-relaxed wrap-break-word whitespace-pre-line">
        {row.message}
      </p>
      <FeedbackReviewActions id={row.id} name={row.name} status={row.status} />
    </article>
  );
}

export function FeedbackReviewList({
  status,
  rows,
  end,
}: {
  status: FeedbackStatus;
  rows: ReviewFeedbackRow[];
  /** Below the cards: loads the next batch (`<ListEnd>`). */
  end?: ReactNode;
}) {
  if (rows.length === 0) {
    const empty = EMPTY[status];
    return (
      <div className="rounded-lg bg-card">
        <EmptyState
          icon={empty.icon}
          title={empty.title}
          description={empty.description}
        />
      </div>
    );
  }
  return (
    <div>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {rows.map((row) => (
          <ReviewCard key={row.id} row={row} />
        ))}
      </div>
      {end}
    </div>
  );
}

export function FeedbackReviewSkeleton() {
  return (
    <>
      <div className="space-y-2">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="flex gap-4 border-b pb-2">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-7 w-24" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-44 w-full rounded-lg" />
        ))}
      </div>
    </>
  );
}
