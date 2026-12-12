"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { fmt } from "@/components/shared/BarList";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { TimelineBucket } from "../lib/dashboard";

const chartConfig = {
  count: {
    label: "Projects",
    color: "var(--primary)",
  },
} satisfies ChartConfig;

export default function ProjectsTimelineChartCanvas({
  buckets,
}: {
  buckets: TimelineBucket[];
}) {
  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-65 w-full">
      <BarChart
        data={buckets}
        margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
      >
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
          cursor={{ fill: "var(--primary-soft)", radius: 4 }}
          content={
            <ChartTooltipContent
              indicator="dot"
              labelFormatter={(_, payload) => {
                const row = payload[0]?.payload as
                  { label?: string } | undefined;
                return row?.label ?? "";
              }}
              formatter={(value) => {
                const count = Number(value ?? 0);
                return (
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="text-muted-foreground">Projects</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {fmt(count)} {count === 1 ? "project" : "projects"}
                    </span>
                  </div>
                );
              }}
            />
          }
        />
        <Bar
          dataKey="count"
          fill="var(--color-count)"
          radius={[4, 4, 0, 0]}
          maxBarSize={38}
        />
      </BarChart>
    </ChartContainer>
  );
}
