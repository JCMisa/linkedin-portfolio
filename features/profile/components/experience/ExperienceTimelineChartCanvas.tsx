"use client";

import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { ExperienceTimelineBar } from "../../lib/experience-dashboard";

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const YEAR_ONLY = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  timeZone: "UTC",
});

const chartConfig = {
  range: {
    label: "Tenure",
    color: "var(--primary)",
  },
} satisfies ChartConfig;

function formatRange(item: ExperienceTimelineBar) {
  const from = SHORT_DATE.format(new Date(item.startMs));
  const to = item.isCurrent
    ? "Present"
    : SHORT_DATE.format(new Date(item.endMs));
  return `${from} – ${to}`;
}

function truncateTick(value: string) {
  return value.length > 18 ? `${value.slice(0, 17)}…` : value;
}

export default function ExperienceTimelineChartCanvas({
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
  const spanMonths = (maxMs - minMs) / (1000 * 60 * 60 * 24 * 30.4375);
  const tickFmt = spanMonths <= 24 ? SHORT_DATE : YEAR_ONLY;
  const safeMax = maxMs > minMs ? maxMs : minMs + 86_400_000;
  const height = Math.max(220, items.length * 40 + 28);

  const data = items.map((item) => ({
    ...item,
    label: item.company ? `${item.title} · ${item.company}` : item.title,
    range: [item.startMs, item.endMs] as [number, number],
  }));

  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto w-full"
      style={{ height }}
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 6, right: 16, left: 4, bottom: 4 }}
      >
        <CartesianGrid horizontal={false} strokeDasharray="3 3" />
        <XAxis
          type="number"
          domain={[minMs, safeMax]}
          tickCount={4}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => tickFmt.format(new Date(Number(v)))}
        />
        <YAxis
          dataKey="title"
          type="category"
          width={122}
          tickLine={false}
          axisLine={false}
          tickFormatter={truncateTick}
        />
        <ChartTooltip
          cursor={{ fill: "var(--primary-soft)", radius: 4 }}
          content={
            <ChartTooltipContent
              indicator="dot"
              labelFormatter={(_, payload) => {
                const row = payload[0]?.payload as
                  (ExperienceTimelineBar & { label?: string }) | undefined;
                return row?.label ?? "";
              }}
              formatter={(_, __, item) => {
                const row = item.payload as ExperienceTimelineBar | undefined;
                if (!row) return null;
                return (
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="text-muted-foreground">
                      {formatRange(row)}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {row.durationLabel}
                    </span>
                  </div>
                );
              }}
            />
          }
        />
        <Bar
          dataKey="range"
          radius={6}
          maxBarSize={20}
          className={onSelectRole ? "cursor-pointer" : undefined}
          onClick={(entry) => {
            if (!onSelectRole) return;
            const payload =
              entry && typeof entry === "object" && "payload" in entry
                ? (entry.payload as { id?: string } | undefined)
                : undefined;
            if (payload?.id) onSelectRole(payload.id);
          }}
        >
          {data.map((item) => (
            <Cell
              key={item.id}
              fill={
                item.isCurrent
                  ? "var(--color-range)"
                  : "var(--color-primary-300)"
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
