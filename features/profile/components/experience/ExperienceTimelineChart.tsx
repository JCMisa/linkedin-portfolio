"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarRangeIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { cn } from "@/lib/utils";
import type { ExperienceTimelineBar } from "../../lib/experience-dashboard";

const PAD = { top: 10, right: 12, bottom: 26, left: 12 };
const ROW_H = 44;
const TRACK_H = 12;
const MAX_ROWS = 7;

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const YEAR_ONLY = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  timeZone: "UTC",
});

function formatRange(item: ExperienceTimelineBar) {
  const from = SHORT_DATE.format(new Date(item.startMs));
  const to = item.isCurrent
    ? "Present"
    : SHORT_DATE.format(new Date(item.endMs));
  return `${from} – ${to}`;
}

function truncateLabel(text: string, maxChars: number) {
  return text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text;
}

function axisTicks(minMs: number, maxMs: number) {
  const spanMonths = (maxMs - minMs) / (1000 * 60 * 60 * 24 * 30.4375);
  const fmtTick = spanMonths <= 24 ? SHORT_DATE : YEAR_ONLY;
  const fractions = spanMonths <= 1 ? [0, 1] : [0, 0.5, 1];
  return fractions.map((f) => ({
    fraction: f,
    label: fmtTick.format(new Date(minMs + (maxMs - minMs) * f)),
  }));
}

function TimelineSvg({
  items,
  minMs,
  maxMs,
  onSelectRole,
}: {
  items: ExperienceTimelineBar[];
  minMs: number;
  maxMs: number;
  onSelectRole?: (id: string) => void;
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

  const height = Math.max(220, PAD.top + PAD.bottom + items.length * ROW_H);
  const innerW = width - PAD.left - PAD.right;
  const span = Math.max(1, maxMs - minMs);
  const xOf = (ms: number) => PAD.left + ((ms - minMs) / span) * innerW;
  const ticks = axisTicks(minMs, maxMs);
  const maxChars = Math.max(24, Math.floor(innerW / 7.5));

  const rowAt = (clientY: number) => {
    const rect = boxRef.current!.getBoundingClientRect();
    const idx = Math.floor((clientY - rect.top - PAD.top) / ROW_H);
    return idx >= 0 && idx < items.length ? idx : null;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      if (active !== null && onSelectRole) {
        e.preventDefault();
        onSelectRole(items[active].id);
      }
      return;
    }
    const prev = e.key === "ArrowUp" || e.key === "ArrowLeft";
    const next = e.key === "ArrowDown" || e.key === "ArrowRight";
    if (!prev && !next) return;
    e.preventDefault();
    setActive((i) =>
      Math.min(
        items.length - 1,
        Math.max(0, (i ?? (prev ? items.length : -1)) + (prev ? -1 : 1)),
      ),
    );
  };

  const activeItem = active !== null ? items[active] : null;
  const tooltipX = activeItem
    ? Math.min(
        Math.max((xOf(activeItem.startMs) + xOf(activeItem.endMs)) / 2, 95),
        width - 95,
      )
    : 0;

  return (
    <>
      <div
        ref={boxRef}
        className={cn(
          "relative touch-pan-y rounded-md outline-offset-4",
          onSelectRole && "cursor-pointer",
        )}
        tabIndex={0}
        role="img"
        aria-label={`Career timeline across ${items.length} roles. Use arrow keys to inspect each role.`}
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
        onPointerMove={(e) => setActive(rowAt(e.clientY))}
        onPointerLeave={() => setActive(null)}
        onClick={(e) => {
          const idx = rowAt(e.clientY);
          if (idx !== null && onSelectRole) onSelectRole(items[idx].id);
        }}
      >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block max-w-full overflow-visible"
          aria-hidden
        >
          {ticks.map((tick) => {
            const x = PAD.left + tick.fraction * innerW;
            const anchor =
              tick.fraction === 0
                ? "start"
                : tick.fraction === 1
                  ? "end"
                  : "middle";
            return (
              <g key={tick.fraction}>
                <line
                  x1={x}
                  x2={x}
                  y1={PAD.top}
                  y2={height - PAD.bottom}
                  className="stroke-border"
                  strokeDasharray="3 3"
                />
                <text
                  x={x}
                  y={height - 6}
                  textAnchor={anchor}
                  className="fill-muted-foreground text-[11px]"
                >
                  {tick.label}
                </text>
              </g>
            );
          })}

          {items.map((item, i) => {
            const rowTop = PAD.top + i * ROW_H;
            const bx = xOf(item.startMs);
            const bw = Math.max(8, xOf(item.endMs) - bx);
            const isActive = active === i;
            const titleText = item.company
              ? `${item.title} · ${item.company}`
              : item.title;

            return (
              <g key={item.id}>
                {isActive && (
                  <rect
                    x={PAD.left - 4}
                    y={rowTop}
                    width={innerW + 8}
                    height={ROW_H - 4}
                    rx={6}
                    className="fill-primary-soft"
                  />
                )}
                <text
                  x={PAD.left}
                  y={rowTop + 14}
                  className={cn(
                    "text-xs font-medium",
                    isActive ? "fill-primary" : "fill-foreground",
                  )}
                >
                  {truncateLabel(titleText, maxChars)}
                </text>
                <rect
                  x={PAD.left}
                  y={rowTop + 21}
                  width={innerW}
                  height={TRACK_H}
                  rx={TRACK_H / 2}
                  className="fill-muted"
                />
                <rect
                  x={bx}
                  y={rowTop + 21}
                  width={bw}
                  height={TRACK_H}
                  rx={TRACK_H / 2}
                  className={cn(
                    "transition-colors",
                    isActive || item.isCurrent
                      ? "fill-primary"
                      : "fill-primary-300",
                  )}
                />
              </g>
            );
          })}
        </svg>

        {activeItem && active !== null && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-sm"
            style={{
              left: tooltipX,
              top: Math.max(0, PAD.top + active * ROW_H - 44),
            }}
          >
            <p className="font-semibold">{activeItem.title}</p>
            <p className="text-muted-foreground">
              {formatRange(activeItem)} · {activeItem.durationLabel}
            </p>
          </div>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {activeItem &&
          `${activeItem.title}${activeItem.company ? ` at ${activeItem.company}` : ""}: ${formatRange(activeItem)}, ${activeItem.durationLabel}`}
      </p>

      <table className="sr-only">
        <caption>Career timeline</caption>
        <thead>
          <tr>
            <th scope="col">Role</th>
            <th scope="col">Period</th>
            <th scope="col">Duration</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>
                {item.title}
                {item.company ? ` (${item.company})` : ""}
              </td>
              <td>{formatRange(item)}</td>
              <td>{item.durationLabel}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/**
 * Pure SVG career timeline showing each dated role's span from start to
 * end (or Present), with hover and keyboard accessibility.
 */
export function ExperienceTimelineChart({
  items,
  minMs,
  maxMs,
  onSelectRole,
}: {
  items: ExperienceTimelineBar[];
  minMs: number;
  maxMs: number;
  onSelectRole?: (id: string) => void;
}) {
  const headingId = useId();
  const visible = items.slice(0, MAX_ROWS);

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col rounded-lg bg-card p-4 sm:p-6"
    >
      <div className="mb-4">
        <h2 id={headingId} className="text-base font-semibold">
          Career timeline
        </h2>
        <p className="text-sm text-muted-foreground">
          {visible.length > 0
            ? `Tenure spans across ${visible.length} ${visible.length === 1 ? "role" : "roles"}`
            : "Role spans over time"}
        </p>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          size="compact"
          icon={CalendarRangeIcon}
          title="No dated roles yet"
          description="Roles with start dates will appear on the timeline."
        />
      ) : (
        <TimelineSvg
          items={visible}
          minMs={minMs}
          maxMs={maxMs}
          onSelectRole={onSelectRole}
        />
      )}
    </section>
  );
}
