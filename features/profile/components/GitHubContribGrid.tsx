"use client";

import { useState } from "react";
import { formatShortDate } from "@/lib/time";
import { cn, plural } from "@/lib/utils";
import type {
  ContributionDay,
  ContributionLevel,
  GitHubContributions,
} from "../lib/github-contributions";

const LEVEL_BG: Record<ContributionLevel, string> = {
  0: "bg-contrib-0",
  1: "bg-contrib-1",
  2: "bg-contrib-2",
  3: "bg-contrib-3",
  4: "bg-contrib-4",
};

const WEEKDAY_LABELS = [
  { row: 1, label: "Mon" },
  { row: 3, label: "Wed" },
  { row: 5, label: "Fri" },
];

/**
 * Live interactive GitHub contribution calendar rendered in the profile cover
 * banner: header summary, clickable year tabs, month/weekday labels, hover
 * daily count readout, and theme-aware intensity legend.
 */
export function GitHubContribGrid({ data }: { data: GitHubContributions }) {
  const [selectedKey, setSelectedKey] = useState(data.series[0]?.key ?? "last");
  const [hoveredDay, setHoveredDay] = useState<ContributionDay | null>(null);

  const active =
    data.series.find((s) => s.key === selectedKey) ?? data.series[0];
  if (!active) return null;

  const summaryText = hoveredDay
    ? `${plural(hoveredDay.count, "contribution")} on ${formatShortDate(
        `${hoveredDay.date}T00:00:00Z`,
        "UTC",
      )}`
    : `${plural(active.totalContributions, "contribution")} ${active.periodLabel}`;

  return (
    <div className="relative z-10 flex h-full w-full flex-col justify-between border-b border-border/60 bg-card/90 p-3 pr-11 backdrop-blur-[2px] sm:px-6 sm:py-4 sm:pr-13 sm:pl-44 lg:pl-48">
      {/* Header row: count readout + clickable year pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a
          href={`https://github.com/${data.username}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-semibold text-foreground tabular-nums hover:text-primary hover:underline sm:text-sm"
        >
          {summaryText}
        </a>

        <div
          role="group"
          aria-label="GitHub contribution year"
          className="flex flex-wrap items-center gap-1"
        >
          {data.series.map((item) => {
            const current = item.key === active.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={current}
                onClick={() => {
                  setSelectedKey(item.key);
                  setHoveredDay(null);
                }}
                className={cn(
                  "cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors",
                  current
                    ? "bg-contrib-active"
                    : "bg-secondary/80 text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Contribution heatmap clipped cleanly from the left; bottom-left clears mobile avatar */}
      <div className="flex min-w-0 items-end justify-end overflow-hidden pl-24 sm:pl-0">
        <div className="flex shrink-0 flex-col gap-1">
          {active.months.length > 0 && (
            <div className="hidden items-center pl-6 text-[10px] leading-none text-muted-foreground sm:flex">
              {active.months.map((month, idx) => (
                <span
                  key={`${month.name}-${idx}`}
                  style={{ width: `${month.totalWeeks * 13}px` }}
                  className="shrink-0 truncate"
                >
                  {month.totalWeeks >= 2 ? month.name : ""}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-start gap-1.5">
            <div className="relative hidden h-22 w-5 shrink-0 text-[10px] leading-none text-muted-foreground sm:block">
              {WEEKDAY_LABELS.map(({ row, label }) => (
                <span
                  key={label}
                  style={{ top: `${row * 13}px` }}
                  className="absolute right-0"
                >
                  {label}
                </span>
              ))}
            </div>

            <div className="flex gap-0.75">
              {active.weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-0.75">
                  {week.map((day, dIdx) => (
                    <span
                      key={day.date || `${wIdx}-${dIdx}`}
                      onMouseEnter={() => setHoveredDay(day)}
                      onMouseLeave={() => setHoveredDay(null)}
                      title={
                        day.date
                          ? `${plural(day.count, "contribution")} on ${day.date}`
                          : undefined
                      }
                      className={cn(
                        "size-2.5 rounded-[2px] transition-transform hover:scale-125",
                        LEVEL_BG[day.level],
                      )}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-right subtle legend on desktop */}
      <div
        aria-hidden="true"
        className="hidden items-center justify-end gap-1 text-[10px] text-muted-foreground sm:flex"
      >
        <span>Less</span>
        {([0, 1, 2, 3, 4] as const).map((lvl) => (
          <span
            key={lvl}
            className={cn("size-2.5 rounded-[2px]", LEVEL_BG[lvl])}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
