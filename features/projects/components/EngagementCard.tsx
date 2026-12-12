import { ThumbsUpIcon } from "lucide-react";
import { BarList, fmt } from "@/components/shared/BarList";
import { EmptyState } from "@/components/shared/EmptyState";
import { REACTION_LABELS } from "../constants";
import type { Liker } from "../hooks";
import type { PostStatsSummary } from "../queries";
import { ReactionIcon } from "./ReactionIcon";
import { LikerRow, ReactionsDialog } from "./Reactions";

/**
 * The project page's public numbers: comment, reply and share totals,
 * reactions by type and the newest people who reacted.
 *
 * Rendered on the server from cached reads, so it can trail the post's own
 * stats row, which updates in the browser as soon as the viewer reacts.
 */
export function EngagementCard({
  projectId,
  stats,
  likers,
}: {
  projectId: string;
  stats: PostStatsSummary;
  /** The newest few; everyone is in the dialog. */
  likers: Liker[];
}) {
  const totals = [
    { label: "Comments", value: stats.comments },
    { label: "Replies", value: stats.replies },
    { label: "Shares", value: stats.shares },
  ];
  const quiet = stats.reactions === 0 && totals.every((t) => t.value === 0);
  const nobodyYet = (
    <EmptyState
      size="compact"
      icon={ThumbsUpIcon}
      title="No reactions yet"
      description="Be the first to react to this project."
    />
  );

  return (
    <section
      aria-labelledby="engagement-heading"
      className="flex flex-col gap-5 rounded-lg bg-card p-4 sm:p-6"
    >
      <h2 id="engagement-heading" className="text-base font-semibold">
        Engagement
      </h2>

      {quiet ? (
        nobodyYet
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-2 text-center">
            {totals.map(({ label, value }) => (
              <div key={label} className="flex min-w-0 flex-col-reverse">
                <dt className="truncate text-xs text-muted-foreground">
                  {label}
                </dt>
                <dd className="text-xl font-semibold tabular-nums">
                  {fmt(value)}
                </dd>
              </div>
            ))}
          </dl>

          <div className="flex flex-col gap-3 border-t pt-4">
            {stats.reactions === 0 ? (
              nobodyYet
            ) : (
              <>
                <h3 className="text-sm font-semibold">
                  Reactions ({fmt(stats.reactions)})
                </h3>
                <BarList
                  items={stats.reactionTypes.map((r) => ({
                    key: r.type,
                    label: (
                      <span className="flex items-center gap-2">
                        <ReactionIcon type={r.type} className="size-4" />
                        {REACTION_LABELS[r.type]}
                      </span>
                    ),
                    value: r.count,
                  }))}
                />
              </>
            )}
          </div>

          {likers.length > 0 && (
            <div className="flex flex-col gap-4 border-t pt-4">
              <h3 className="text-sm font-semibold">Latest reactions</h3>
              <ul className="flex flex-col gap-4">
                {likers.map((liker) => (
                  <li key={liker.likeId}>
                    <LikerRow liker={liker} />
                  </li>
                ))}
              </ul>
              {stats.reactions > likers.length && (
                <ReactionsDialog
                  projectId={projectId}
                  total={stats.reactions}
                />
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
