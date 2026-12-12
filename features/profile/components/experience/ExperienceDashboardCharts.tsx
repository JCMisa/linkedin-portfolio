"use client";

import type { ExperienceDashboardData } from "../../lib/experience-dashboard";
import { useExperienceFilters } from "../../use-experience-filters";
import { ExperienceBreakdown } from "./ExperienceBreakdown";
import { ExperienceTimelineChart } from "./ExperienceTimelineChart";

function scrollToId(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({
    behavior: reduced ? "auto" : "smooth",
    block: "start",
  });
}

/**
 * Connects the timeline and breakdown charts to URL filters and smooth
 * anchor scrolling; rendered inside <Suspense> so the static shell keeps
 * prerendering.
 */
export function ConnectedExperienceCharts({
  data,
}: {
  data: ExperienceDashboardData;
}) {
  const { search, status, setSearch, reset } = useExperienceFilters();

  const handleSelectSkill = (skill: string) => {
    const same = search.trim().toLowerCase() === skill.toLowerCase();
    setSearch(same ? "" : skill);
    scrollToId("experience-list");
  };

  const handleSelectRole = (id: string) => {
    if (search || status) {
      void reset();
      requestAnimationFrame(() => scrollToId(`experience-${id}`));
      return;
    }
    scrollToId(`experience-${id}`);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ExperienceTimelineChart
        items={data.timeline.items}
        minMs={data.timeline.minMs}
        maxMs={data.timeline.maxMs}
        onSelectRole={handleSelectRole}
      />
      <ExperienceBreakdown
        topSkills={data.topSkills}
        roleDurations={data.roleDurations}
        activeSkill={search}
        onSelectSkill={handleSelectSkill}
        onSelectRole={handleSelectRole}
      />
    </div>
  );
}
