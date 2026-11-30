import { BarChart3Icon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { getConcernStats } from "../queries";
import { topicLabel } from "../constants";

function formatHours(hours: number | null) {
  if (hours === null) return "—";
  if (hours < 1) return "< 1 h";
  if (hours < 48) return `${Math.round(hours)} h`;
  return `${Math.round(hours / 24)} days`;
}

/**
 * Public, aggregate-only message stats: headline tiles plus a single-series
 * bar list by topic (one hue, values as text, so no legend or color key).
 */
export default async function InquiryInsights() {
  const stats = await getConcernStats();
  const max = Math.max(1, ...stats.byTopic.map((t) => t.count));
  const resolvedPct =
    stats.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : null;

  const tiles = [
    { label: "Messages", value: String(stats.total) },
    {
      label: "Resolved",
      value: resolvedPct === null ? "—" : `${resolvedPct}%`,
    },
    {
      label: "Typical resolution",
      value: formatHours(stats.medianResolveHours),
    },
    { label: "Voice calls", value: String(stats.voiceCalls) },
  ];

  return (
    <section
      aria-labelledby="insights-heading"
      className="space-y-5 rounded-lg border bg-card p-5 sm:p-6"
    >
      <div>
        <h2 id="insights-heading" className="text-base font-semibold">
          Inbox at a glance
        </h2>
        <p className="text-sm text-muted-foreground">
          Totals only. No names or message contents are shown.
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-lg border p-3">
            <dt className="text-xs text-muted-foreground">{tile.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">
              {tile.value}
            </dd>
          </div>
        ))}
      </dl>

      {stats.byTopic.length > 0 ? (
        <div>
          <h3 className="mb-3 text-sm font-semibold">Messages by topic</h3>
          <ul className="space-y-2.5">
            {stats.byTopic.map(({ topic, count }) => (
              <li
                key={topic}
                className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3 text-sm"
              >
                <span className="truncate text-muted-foreground">
                  {topicLabel(topic)}
                </span>
                <span className="h-2 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${(count / max) * 100}%` }}
                    title={`${topicLabel(topic)}: ${count}`}
                  />
                </span>
                <span className="text-right font-semibold tabular-nums">
                  {count}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <EmptyState
          size="compact"
          icon={BarChart3Icon}
          title="No messages yet"
          description="Be the first to reach out."
        />
      )}
    </section>
  );
}
