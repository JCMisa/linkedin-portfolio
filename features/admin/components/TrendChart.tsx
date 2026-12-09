"use client";

import { useId, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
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

/**
 * Daily activity for one metric at a time (one hue, the theme accent).
 * Switching metrics keeps a single y-axis, so nothing is compared across
 * different scales.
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
  const gradientId = useId();
  const headingId = useId();

  const meta = series.find((s) => s.key === metric) ?? series[0];

  const chartData = useMemo(
    () =>
      days.map((day, i) => ({
        day,
        label: dayLabel.format(parseDay(day)),
        longLabel: longDayLabel.format(parseDay(day)),
        value: meta.values[i] ?? 0,
      })),
    [days, meta.values],
  );

  const chartConfig = useMemo(
    () =>
      ({
        value: {
          label: meta.label,
          color: "var(--primary)",
        },
      }) satisfies ChartConfig,
    [meta.label],
  );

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
              onClick={() => setMetric(m.key)}
              className={cn(
                "flex shrink-0 cursor-pointer flex-col items-start rounded-md border px-3 py-1.5 text-left transition-colors",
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

      <ChartContainer config={chartConfig} className="aspect-auto h-55 w-full">
        <AreaChart
          data={chartData}
          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="5%"
                stopColor="var(--color-value)"
                stopOpacity={0.28}
              />
              <stop
                offset="95%"
                stopColor="var(--color-value)"
                stopOpacity={0.02}
              />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={24}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={32}
          />
          <ChartTooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
            content={
              <ChartTooltipContent
                indicator="dot"
                labelFormatter={(_, payload) => {
                  const row = payload[0]?.payload as
                    { longLabel?: string } | undefined;
                  return row?.longLabel ?? "";
                }}
                formatter={(value) => (
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="text-muted-foreground">{meta.label}</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {Number(value ?? 0).toLocaleString("en-US")} {meta.unit}
                    </span>
                  </div>
                )}
              />
            }
          />
          <Area
            dataKey="value"
            type="monotone"
            fill={`url(#${gradientId})`}
            stroke="var(--color-value)"
            strokeWidth={2}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ChartContainer>

      <div className="sr-only">
        <table>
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
                <td>{meta.values[i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
