"use client";

import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { fmt } from "@/components/shared/BarList";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { CertificateYearBucket } from "../lib/dashboard";

const chartConfig = {
  count: {
    label: "Certificates",
    color: "var(--primary)",
  },
} satisfies ChartConfig;

export default function CertificatesYearChartCanvas({
  buckets,
  activeYear,
  onSelectYear,
}: {
  buckets: CertificateYearBucket[];
  activeYear?: number | null;
  onSelectYear?: (year: number) => void;
}) {
  const activeKey = activeYear ? String(activeYear) : null;

  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto h-[250px] w-full"
    >
      <BarChart
        data={buckets}
        margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
      >
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="year"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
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
                  { year?: string } | undefined;
                return row?.year ?? "";
              }}
              formatter={(value) => {
                const count = Number(value ?? 0);
                return (
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="text-muted-foreground">Certificates</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {fmt(count)}{" "}
                      {count === 1 ? "certificate" : "certificates"}
                    </span>
                  </div>
                );
              }}
            />
          }
        />
        <Bar
          dataKey="count"
          radius={[4, 4, 0, 0]}
          maxBarSize={42}
          className={onSelectYear ? "cursor-pointer" : undefined}
          onClick={(entry) => {
            if (!onSelectYear) return;
            const payload =
              entry && typeof entry === "object" && "payload" in entry
                ? (entry.payload as { year?: string } | undefined)
                : undefined;
            const yr = Number(payload?.year);
            if (Number.isInteger(yr) && yr > 0) onSelectYear(yr);
          }}
        >
          {buckets.map((bucket) => (
            <Cell
              key={bucket.year}
              fill={
                !activeKey || bucket.year === activeKey
                  ? "var(--color-count)"
                  : "var(--color-primary-200)"
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
