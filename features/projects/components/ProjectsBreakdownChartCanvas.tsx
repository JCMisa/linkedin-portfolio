"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  XAxis,
  YAxis,
} from "recharts";
import { fmt } from "@/components/shared/BarList";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

export type BreakdownChartDatum = {
  key: string;
  name: string;
  count: number;
  active: boolean;
};

const chartConfig = {
  count: {
    label: "Projects",
    color: "var(--primary)",
  },
} satisfies ChartConfig;

function truncateTick(value: string) {
  return value.length > 16 ? `${value.slice(0, 15)}…` : value;
}

export default function ProjectsBreakdownChartCanvas({
  data,
  onSelect,
}: {
  data: BreakdownChartDatum[];
  onSelect?: (key: string) => void;
}) {
  const hasActive = data.some((d) => d.active);
  const height = Math.max(180, data.length * 34 + 16);

  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto w-full"
      style={{ height }}
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 36, left: 4, bottom: 4 }}
      >
        <CartesianGrid horizontal={false} strokeDasharray="3 3" />
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis
          dataKey="name"
          type="category"
          width={118}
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
                  { name?: string } | undefined;
                return row?.name ?? "";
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
          radius={[0, 4, 4, 0]}
          maxBarSize={22}
          className={onSelect ? "cursor-pointer" : undefined}
          onClick={(entry) => {
            if (!onSelect) return;
            const payload =
              entry && typeof entry === "object" && "payload" in entry
                ? (entry.payload as { key?: string } | undefined)
                : undefined;
            if (payload?.key) onSelect(payload.key);
          }}
        >
          {data.map((item) => (
            <Cell
              key={item.key}
              fill={
                !hasActive || item.active
                  ? "var(--color-count)"
                  : "var(--color-primary-200)"
              }
            />
          ))}
          <LabelList
            dataKey="count"
            position="right"
            offset={8}
            className="fill-foreground text-xs font-semibold tabular-nums"
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
