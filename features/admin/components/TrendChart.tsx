"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** One line the chart can show: a value per day and the window's total. */
export type TrendSeries = {
  key: string;
  label: string;
  /** "reactions": the tooltip reads "3 reactions". */
  unit: string;
  values: number[];
  total: number;
};

const HEIGHT = 220;
const PAD = { top: 12, right: 12, bottom: 26, left: 32 };

const dayLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const longDayLabel = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
/** "2026-11-30" → a Date at UTC midnight (labels format in UTC too). */
const parseDay = (day: string) => new Date(`${day}T00:00:00Z`);

/** A round axis maximum with at most 4 steps of 1/2/5 × 10ⁿ. */
function niceScale(max: number) {
  if (max <= 4) return { max: Math.max(max, 1), step: 1 };
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  return { max: Math.ceil(max / step) * step, step };
}

/**
 * Daily activity for one metric at a time (one hue, the theme accent).
 * Switching metrics keeps a single y-axis, so nothing is compared across
 * different scales. Hover or arrow keys move the crosshair.
 */
export function TrendChart({
  days,
  series,
  initial,
  title = "Daily activity",
}: {
  days: string[];
  series: TrendSeries[];
  /** The series shown first (defaults to the first). */
  initial?: string;
  title?: string;
}) {
  const [metric, setMetric] = useState(initial ?? series[0].key);
  const [active, setActive] = useState<number | null>(null);
  const [width, setWidth] = useState(640);
  const boxRef = useRef<HTMLDivElement>(null);
  const gradientId = useId();
  const headingId = useId();

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(280, Math.round(entry.contentRect.width))),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const meta = series.find((s) => s.key === metric) ?? series[0];
  const values = meta.values;
  const { max, step } = niceScale(Math.max(0, ...values));
  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (values.length > 1 ? (i / (values.length - 1)) * innerW : 0);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;

  const { line, area } = useMemo(() => {
    const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    const linePath = `M${pts.join("L")}`;
    const base = (PAD.top + innerH).toFixed(1);
    return {
      line: linePath,
      area: `${linePath}L${x(values.length - 1).toFixed(1)},${base}L${PAD.left},${base}Z`,
    };
    // x/y derive from width, max and values
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, width, max]);

  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
  const labelIdx = [0, Math.floor((values.length - 1) / 2), values.length - 1];

  const indexAt = (clientX: number) => {
    const rect = boxRef.current!.getBoundingClientRect();
    const ratio = (clientX - rect.left - PAD.left) / innerW;
    return Math.min(
      values.length - 1,
      Math.max(0, Math.round(ratio * (values.length - 1))),
    );
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const delta = e.key === "ArrowLeft" ? -1 : 1;
    setActive((i) =>
      Math.min(values.length - 1, Math.max(0, (i ?? values.length) + delta)),
    );
  };

  const tooltipLeft =
    active === null ? 0 : Math.min(Math.max(x(active), 70), width - 70);

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-lg bg-card p-4 sm:p-6"
    >
      <div className="mb-4 space-y-3">
        <h2 id={headingId} className="text-base font-semibold">
          {title}
        </h2>
        <div
          role="group"
          aria-label="Metric"
          data-drag-scroll
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6"
        >
          {series.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={meta.key === m.key}
              onClick={() => {
                setMetric(m.key);
                setActive(null);
              }}
              className={cn(
                "flex shrink-0 flex-col items-start rounded-md border px-3 py-1.5 text-left transition-colors",
                meta.key === m.key
                  ? "border-primary bg-primary-soft"
                  : "hover:bg-accent",
              )}
            >
              <span className="text-xs text-muted-foreground">{m.label}</span>
              <span className="text-sm font-semibold tabular-nums">
                {m.total.toLocaleString("en-US")}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div
        ref={boxRef}
        className="relative touch-pan-y rounded-md outline-offset-4"
        tabIndex={0}
        role="img"
        aria-label={`${meta.label} per day, ${dayLabel.format(parseDay(days[0]))} to ${dayLabel.format(parseDay(days[days.length - 1]))}. Use the arrow keys to read each day.`}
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
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
          </defs>

          {/* Recessive grid and y labels */}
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

          {/* x labels: first, middle, last */}
          {[...new Set(labelIdx)].map((i, n, all) => (
            <text
              key={i}
              x={x(i)}
              y={HEIGHT - 6}
              textAnchor={
                n === 0 ? "start" : n === all.length - 1 ? "end" : "middle"
              }
              className="fill-muted-foreground text-[11px]"
            >
              {dayLabel.format(parseDay(days[i]))}
            </text>
          ))}

          <path d={area} fill={`url(#${gradientId})`} />
          <path
            d={line}
            fill="none"
            className="stroke-primary"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {active !== null && (
            <g>
              <line
                x1={x(active)}
                x2={x(active)}
                y1={PAD.top}
                y2={PAD.top + innerH}
                className="stroke-muted-foreground"
                strokeWidth={1}
              />
              <circle
                cx={x(active)}
                cy={y(values[active])}
                r={5}
                className="fill-primary stroke-card"
                strokeWidth={2}
              />
            </g>
          )}
        </svg>

        {active !== null && (
          <div
            className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-sm"
            style={{ left: tooltipLeft }}
          >
            <p className="text-muted-foreground">
              {longDayLabel.format(parseDay(days[active]))}
            </p>
            <p className="font-semibold tabular-nums">
              {values[active].toLocaleString("en-US")} {meta.unit}
            </p>
          </div>
        )}
      </div>

      {/* Announces the day under the crosshair while using arrow keys */}
      <p className="sr-only" aria-live="polite">
        {active !== null &&
          `${longDayLabel.format(parseDay(days[active]))}: ${values[active]} ${meta.unit}`}
      </p>

      {/* The same numbers for screen readers */}
      <table className="sr-only">
        <caption>{meta.label} per day</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">{meta.label}</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day, i) => (
            <tr key={day}>
              <td>{longDayLabel.format(parseDay(day))}</td>
              <td>{values[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
