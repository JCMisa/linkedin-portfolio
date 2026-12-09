"use client";

import { useId, useState, type ReactNode } from "react";
import { LayersIcon } from "lucide-react";
import { BarList } from "@/components/shared/BarList";
import { EmptyState } from "@/components/shared/EmptyState";
import { cn } from "@/lib/utils";
import type { ProjectCategory } from "../constants";
import type {
  CategoryBreakdownItem,
  TechBreakdownItem,
} from "../lib/dashboard";
import { useProjectFilters } from "../use-project-filters";

type BreakdownView = "stack" | "categories";

export interface ProjectsBreakdownFilterProps {
  activeCategory?: ProjectCategory | null;
  activeQuery?: string;
  onSelectCategory?: (category: ProjectCategory) => void;
  onSelectTech?: (tech: string) => void;
}

type Props = ProjectsBreakdownFilterProps & {
  categories: CategoryBreakdownItem[];
  topTechnologies: TechBreakdownItem[];
};

const VIEW_TABS: { key: BreakdownView; label: string }[] = [
  { key: "stack", label: "Top stack" },
  { key: "categories", label: "By category" },
];

function FilterLabel({
  label,
  active,
  onClick,
  translateNo = false,
}: {
  label: string;
  active: boolean;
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
 * Horizontal bar breakdown of projects by top technology or category.
 * Supports optional click-to-filter callbacks wired in the dashboard.
 */
export function ProjectsBreakdown({
  categories,
  topTechnologies,
  activeCategory,
  activeQuery,
  onSelectCategory,
  onSelectTech,
}: Props) {
  const [view, setView] = useState<BreakdownView>("stack");
  const headingId = useId();
  const normalizedQuery = activeQuery?.trim().toLowerCase() ?? "";

  const items: { key: string; label: ReactNode; value: number }[] =
    view === "stack"
      ? topTechnologies.map((tech) => ({
          key: tech.name,
          value: tech.count,
          label: (
            <FilterLabel
              label={tech.name}
              translateNo
              active={normalizedQuery === tech.name.toLowerCase()}
              onClick={onSelectTech ? () => onSelectTech(tech.name) : undefined}
            />
          ),
        }))
      : categories.map((cat) => ({
          key: cat.key,
          value: cat.count,
          label: (
            <FilterLabel
              label={cat.label}
              active={activeCategory === cat.key}
              onClick={
                onSelectCategory ? () => onSelectCategory(cat.key) : undefined
              }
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
            {view === "stack" ? "Top technologies" : "Projects by category"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {view === "stack"
              ? "Most frequently used stack across projects"
              : "Distribution across project categories"}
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
          title="No technologies tagged yet"
          description="Tech stack tags from projects will appear here."
        />
      ) : (
        <BarList items={items} />
      )}
    </section>
  );
}

function scrollToProjectsList() {
  const target = document.getElementById("projects-list");
  if (!target) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({
    behavior: reduced ? "auto" : "smooth",
    block: "start",
  });
}

/** Connects the breakdown bars to the URL search/category filters. */
export function ConnectedProjectsBreakdown({
  categories,
  topTechnologies,
}: Pick<Props, "categories" | "topTechnologies">) {
  const { search, setSearch, category, setCategory } = useProjectFilters();

  const handleSelectCategory = (next: ProjectCategory) => {
    setCategory(category === next ? null : next);
    scrollToProjectsList();
  };

  const handleSelectTech = (tech: string) => {
    const same = search.trim().toLowerCase() === tech.toLowerCase();
    setSearch(same ? "" : tech);
    scrollToProjectsList();
  };

  return (
    <ProjectsBreakdown
      categories={categories}
      topTechnologies={topTechnologies}
      activeCategory={category}
      activeQuery={search}
      onSelectCategory={handleSelectCategory}
      onSelectTech={handleSelectTech}
    />
  );
}
