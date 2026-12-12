"use client";

import { useId, useState } from "react";
import dynamic from "next/dynamic";
import { LayersIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ProjectCategory } from "../constants";
import type {
  CategoryBreakdownItem,
  TechBreakdownItem,
} from "../lib/dashboard";
import { useProjectFilters } from "../use-project-filters";
import type { BreakdownChartDatum } from "./ProjectsBreakdownChartCanvas";

const BreakdownBarChart = dynamic(
  () => import("./ProjectsBreakdownChartCanvas"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-65 w-full rounded-md" />,
  },
);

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

/**
 * Horizontal shadcn BarChart breakdown of projects by top technology or
 * category, supporting click-to-filter in the browser.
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

  const data: BreakdownChartDatum[] =
    view === "stack"
      ? topTechnologies.map((tech) => ({
          key: tech.name,
          name: tech.name,
          count: tech.count,
          active: normalizedQuery === tech.name.toLowerCase(),
        }))
      : categories.map((cat) => ({
          key: cat.key,
          name: cat.label,
          count: cat.count,
          active: activeCategory === cat.key,
        }));

  const handleSelect =
    view === "stack"
      ? onSelectTech
      : onSelectCategory
        ? (key: string) => onSelectCategory(key as ProjectCategory)
        : undefined;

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

      {data.length === 0 ? (
        <EmptyState
          size="compact"
          icon={LayersIcon}
          title="No technologies tagged yet"
          description="Tech stack tags from projects will appear here."
        />
      ) : (
        <>
          <BreakdownBarChart data={data} onSelect={handleSelect} />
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
                    Filter by {item.name} ({item.count}{" "}
                    {item.count === 1 ? "project" : "projects"})
                  </button>
                ) : (
                  <span>
                    {item.name}: {item.count}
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
