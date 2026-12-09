"use client";

import { useId, useState } from "react";
import dynamic from "next/dynamic";
import { LayersIcon } from "lucide-react";
import { fmt } from "@/components/shared/BarList";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type {
  ExperienceDurationItem,
  ExperienceSkillItem,
} from "../../lib/experience-dashboard";
import type { ExperienceBreakdownDatum } from "./ExperienceBreakdownChartCanvas";

const BreakdownBarChart = dynamic(
  () => import("./ExperienceBreakdownChartCanvas"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[240px] w-full rounded-md" />,
  },
);

type BreakdownView = "skills" | "duration";

export interface ExperienceBreakdownFilterProps {
  activeSkill?: string;
  onSelectSkill?: (skill: string) => void;
  onSelectRole?: (id: string) => void;
}

type Props = ExperienceBreakdownFilterProps & {
  topSkills: ExperienceSkillItem[];
  roleDurations: ExperienceDurationItem[];
};

const VIEW_TABS: { key: BreakdownView; label: string }[] = [
  { key: "skills", label: "Top skills" },
  { key: "duration", label: "Role duration" },
];

/**
 * Horizontal shadcn BarChart toggling between skills most frequently used
 * across roles and role durations (in months).
 */
export function ExperienceBreakdown({
  topSkills,
  roleDurations,
  activeSkill,
  onSelectSkill,
  onSelectRole,
}: Props) {
  const [view, setView] = useState<BreakdownView>(
    topSkills.length > 0 ? "skills" : "duration",
  );
  const headingId = useId();
  const normalizedSkill = activeSkill?.trim().toLowerCase() ?? "";

  const data: ExperienceBreakdownDatum[] =
    view === "skills"
      ? topSkills.map((skill) => ({
          key: skill.name,
          name: skill.name,
          value: skill.count,
          valueLabel: fmt(skill.count),
          tooltipLabel: skill.name,
          tooltipValue: `${fmt(skill.count)} ${skill.count === 1 ? "role" : "roles"}`,
          active: normalizedSkill === skill.name.toLowerCase(),
        }))
      : roleDurations.map((role) => ({
          key: role.id,
          name: role.title,
          value: role.months,
          valueLabel: `${fmt(role.months)} mo${role.months === 1 ? "" : "s"}`,
          tooltipLabel: role.company
            ? `${role.title} · ${role.company}`
            : role.title,
          tooltipValue: role.durationLabel,
          active: false,
        }));

  const handleSelect = view === "skills" ? onSelectSkill : onSelectRole;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col rounded-lg bg-card p-4 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="text-base font-semibold">
            {view === "skills" ? "Top skills used" : "Tenure by role"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {view === "skills"
              ? "Most frequently applied skills across roles"
              : "Duration in months per role"}
          </p>
        </div>

        <div
          role="group"
          aria-label="Breakdown view"
          className="flex shrink-0 rounded-full border bg-background p-0.5"
        >
          {VIEW_TABS.map((tab) => {
            const selected = view === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={selected}
                onClick={() => setView(tab.key)}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {data.length === 0 ? (
        <EmptyState
          size="compact"
          icon={LayersIcon}
          title={
            view === "skills" ? "No skills tagged yet" : "No dated roles yet"
          }
          description={
            view === "skills"
              ? "Skills from roles or descriptions will appear here."
              : "Roles with start dates will appear here."
          }
        />
      ) : (
        <>
          <BreakdownBarChart
            data={data}
            metricLabel={view === "skills" ? "Roles" : "Duration"}
            onSelect={handleSelect}
          />
          <ul className="sr-only">
            {data.map((item) => (
              <li key={item.key}>
                {handleSelect ? (
                  <button
                    type="button"
                    className="sr-only"
                    aria-pressed={item.active}
                    onClick={() => handleSelect(item.key)}
                  >
                    {item.name}: {item.tooltipValue}
                  </button>
                ) : (
                  <span>
                    {item.name}: {item.tooltipValue}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
