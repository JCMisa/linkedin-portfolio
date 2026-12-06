"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BarChart3Icon } from "lucide-react";
import { fmt } from "@/components/shared/BarList";
import { EmptyState } from "@/components/shared/EmptyState";
import { cn } from "@/lib/utils";
import type { TimelineBucket, TimelineGranularity } from "../lib/dashboard";

const HEIGHT = 220;
const PAD = { top: 16, right: 12, bottom: 28, left: 32 };

const GRANULARITY_LABEL: Record<TimelineGranularity, string> = {
  month: "month",
  quarter: "quarter",
  year: "year",
};

/** Round axis maximum with at most 4 steps of 1/2/5 × 10ⁿ. */
function niceScale(max: number) {
  if (max <= 4) return { max: Math.max(max, 1), step: 1 };
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  return { max: Math.ceil(max / step) * step, step };
}

function barLabel(count: number) {
  return `${fmt(count)} ${count === 1 ? "project" : "projects"}`;
}

function TimelineChartCanvas({
  buckets,
  granularity,
}: {
  buckets: TimelineBucket[];
  granularity: TimelineGranularity;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [width, setWidth] = useState(560);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(280, Math.round(entry.contentRect.width))),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { max, step } = niceScale(Math.max(0, ...buckets.map((b) => b.count)));
  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const slotW = innerW / buckets.length;
  const barW = Math.min(36, Math.max(8, slotW * 0.62));
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const centerX = (i: number) => PAD.left + (i + 0.5) * slotW;
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
  const labelIndices = [
    ...new Set([0, Math.floor((buckets.length - 1) / 2), buckets.length - 1]),
  ];

  const indexAt = (clientX: number) => {
    const rect = boxRef.current!.getBoundingClientRect();
    const ratio = (clientX - rect.left - PAD.left) / innerW;
    return Math.min(
      buckets.length - 1,
      Math.max(0, Math.floor(ratio * buckets.length)),
    );
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const delta = e.key === "ArrowLeft" ? -1 : 1;
    setActive((i) =>
      Math.min(buckets.length - 1, Math.max(0, (i ?? buckets.length) + delta)),
    );
  };

  const tooltipLeft =
    active === null ? 0 : Math.min(Math.max(centerX(active), 70), width - 70);
  const firstLabel = buckets[0].label;
  const lastLabel = buckets[buckets.length - 1].label;

  return (
    <>
      <div
        ref={boxRef}
        className="relative touch-pan-y rounded-md outline-offset-4"
        tabIndex={0}
        role="img"
        aria-label={`Projects shipped per ${GRANULARITY_LABEL[granularity]}, ${firstLabel} to ${lastLabel}. Use the arrow keys to read each period.`}
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
        onPointerMove={(e) => setActive(indexAt(e.clientX))}
        onPointerLeave={() => setActive(null)}
      >
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          className="block max-w-full overflow-visible"
          aria-hidden
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(t)}
                y2={y(t)}
                className="stroke-border"
                strokeDasharray={t === 0 ? undefined : "3 3"}
              />
              <text
                x={PAD.left - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-muted-foreground text-[11px] tabular-nums"
              >
                {t}
              </text>
            </g>
          ))}

          {buckets.map((bucket, i) => {
            const h =
              bucket.count > 0
                ? Math.max(4, PAD.top + innerH - y(bucket.count))
                : 0;
            const bx = centerX(i) - barW / 2;
            const by = PAD.top + innerH - h;
            const isActive = active === i;
            return (
              <g key={bucket.key}>
                {isActive && (
                  <rect
                    x={PAD.left + i * slotW}
                    y={PAD.top}
                    width={slotW}
                    height={innerH}
                    rx={4}
                    className="fill-primary-soft"
                  />
                )}
                {h > 0 && (
                  <rect
                    x={bx}
                    y={by}
                    width={barW}
                    height={h}
                    rx={4}
                    className={cn(
                      "transition-colors",
                      isActive ? "fill-primary" : "fill-primary-400",
                    )}
                  />
                )}
              </g>
            );
          })}

          {labelIndices.map((i, n, all) => (
            <text
              key={buckets[i].key}
              x={centerX(i)}
              y={HEIGHT - 6}
              textAnchor={
                all.length === 1
                  ? "middle"
                  : n === 0
                    ? "start"
                    : n === all.length - 1
                      ? "end"
                      : "middle"
              }
              className="fill-muted-foreground text-[11px]"
            >
              {buckets[i].label}
            </text>
          ))}
        </svg>

        {active !== null && (
          <div
            className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-sm"
            style={{ left: tooltipLeft }}
          >
            <p className="text-muted-foreground">{buckets[active].label}</p>
            <p className="font-semibold tabular-nums">
              {barLabel(buckets[active].count)}
            </p>
          </div>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {active !== null &&
          `${buckets[active].label}: ${barLabel(buckets[active].count)}`}
      </p>

      <table className="sr-only">
        <caption>Projects shipped per {GRANULARITY_LABEL[granularity]}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Projects</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket) => (
            <tr key={bucket.key}>
              <td>{bucket.label}</td>
              <td>{bucket.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/**
 * Pure SVG bar chart showing projects shipped over time (by month, quarter,
 * or year depending on portfolio span). Keyboard and screen-reader accessible.
 */
export function ProjectsTimelineChart({
  buckets,
  granularity,
  totalProjects,
}: {
  buckets: TimelineBucket[];
  granularity: TimelineGranularity;
  totalProjects: number;
}) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col justify-between rounded-lg bg-card p-4 sm:p-6"
    >
      <div className="mb-4">
        <h2 id={headingId} className="text-base font-semibold">
          Projects over time
        </h2>
        <p className="text-sm text-muted-foreground">
          {totalProjects > 0
            ? `${barLabel(totalProjects)} grouped by ${GRANULARITY_LABEL[granularity]}`
            : "Timeline by release period"}
        </p>
      </div>

      {buckets.length === 0 ? (
        <EmptyState
          size="compact"
          icon={BarChart3Icon}
          title="No timeline data yet"
          description="Projects will appear here once published."
        />
      ) : (
        <TimelineChartCanvas buckets={buckets} granularity={granularity} />
      )}
    </section>
  );
}
