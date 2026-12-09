"use client";

import { useId, useState, type ReactNode } from "react";
import { LayersIcon } from "lucide-react";
import { BarList } from "@/components/shared/BarList";
import { EmptyState } from "@/components/shared/EmptyState";
import { cn } from "@/lib/utils";
import type {
  ExperienceDurationItem,
  ExperienceSkillItem,
} from "../../lib/experience-dashboard";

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

function ClickableLabel({
  label,
  active = false,
  onClick,
  translateNo = false,
}: {
  label: string;
  active?: boolean;
  onClick?: () => void;
  translateNo?: boolean;
}) {
  if (!onClick) {
    return (
      <span translate={translateNo ? "no" : undefined} className="truncate">
        {label}
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      translate={translateNo ? "no" : undefined}
      className={cn(
        "cursor-pointer truncate rounded-sm text-left transition-colors hover:text-primary hover:underline",
        active && "font-semibold text-primary",
      )}
    >
      {label}
    </button>
  );
}

/**
 * Horizontal bar breakdown toggling between skills most frequently used across
 * roles and role durations (in months).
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

  const items: {
    key: string;
    label: ReactNode;
    value: number;
    hint?: string;
  }[] =
    view === "skills"
      ? topSkills.map((skill) => ({
          key: skill.name,
          value: skill.count,
          hint: `${skill.count} ${skill.count === 1 ? "role" : "roles"}`,
          label: (
            <ClickableLabel
              label={skill.name}
              translateNo
              active={normalizedSkill === skill.name.toLowerCase()}
              onClick={
                onSelectSkill ? () => onSelectSkill(skill.name) : undefined
              }
            />
          ),
        }))
      : roleDurations.map((role) => ({
          key: role.id,
          value: role.months,
          hint: role.company
            ? `${role.durationLabel} · ${role.company}`
            : role.durationLabel,
          label: (
            <ClickableLabel
              label={role.title}
              onClick={onSelectRole ? () => onSelectRole(role.id) : undefined}
            />
          ),
        }));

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

      {items.length === 0 ? (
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
        <BarList items={items} />
      )}
    </section>
  );
}
