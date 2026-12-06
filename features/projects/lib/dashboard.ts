import {
  PROJECT_CATEGORIES,
  PROJECT_CATEGORY_LABELS,
  type ProjectCategory,
} from "../constants";

export type DashboardProjectRow = {
  category: string | null;
  techStacks: string[] | null;
  createdAt: Date;
};

export type DashboardTotals = {
  reactions: number;
  comments: number;
  shares: number;
};

export type TimelineGranularity = "month" | "quarter" | "year";

export type TimelineBucket = {
  key: string;
  label: string;
  count: number;
};

export type CategoryBreakdownItem = {
  key: ProjectCategory;
  label: string;
  count: number;
};

export type TechBreakdownItem = {
  name: string;
  count: number;
};

export type ProjectsDashboardStats = {
  kpis: {
    projects: number;
    reactions: number;
    comments: number;
    shares: number;
    topTech: TechBreakdownItem | null;
  };
  timeline: {
    granularity: TimelineGranularity;
    buckets: TimelineBucket[];
  };
  categories: CategoryBreakdownItem[];
  topTechnologies: TechBreakdownItem[];
};

const MAX_TOP_TECHNOLOGIES = 8;

const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function isProjectCategory(value: string | null): value is ProjectCategory {
  return (
    value !== null && (PROJECT_CATEGORIES as readonly string[]).includes(value)
  );
}

function buildCategories(rows: DashboardProjectRow[]): CategoryBreakdownItem[] {
  const counts = new Map<ProjectCategory, number>(
    PROJECT_CATEGORIES.map((category) => [category, 0]),
  );
  for (const row of rows) {
    if (isProjectCategory(row.category)) {
      counts.set(row.category, (counts.get(row.category) ?? 0) + 1);
    }
  }
  return [...PROJECT_CATEGORIES]
    .map((key) => ({
      key,
      label: PROJECT_CATEGORY_LABELS[key],
      count: counts.get(key) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        PROJECT_CATEGORIES.indexOf(a.key) - PROJECT_CATEGORIES.indexOf(b.key),
    );
}

function buildTechnologies(rows: DashboardProjectRow[]): TechBreakdownItem[] {
  // Track per normalized key: unique project count and frequency of each spelling.
  const entries = new Map<
    string,
    { count: number; variants: Map<string, number> }
  >();

  for (const row of rows) {
    const seenInProject = new Set<string>();
    for (const raw of row.techStacks ?? []) {
      const label = raw.trim();
      if (!label) continue;
      const key = label.toLowerCase();
      if (seenInProject.has(key)) continue;
      seenInProject.add(key);

      let entry = entries.get(key);
      if (!entry) {
        entry = { count: 0, variants: new Map() };
        entries.set(key, entry);
      }
      entry.count += 1;
      entry.variants.set(label, (entry.variants.get(label) ?? 0) + 1);
    }
  }

  const pickLabel = (variants: Map<string, number>) => {
    let best = "";
    let bestHits = -1;
    for (const [label, hits] of variants) {
      if (hits > bestHits) {
        best = label;
        bestHits = hits;
      }
    }
    return best;
  };

  return [...entries.values()]
    .map(({ count, variants }) => ({ name: pickLabel(variants), count }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.name.localeCompare(b.name, "en-US", { sensitivity: "base" }),
    );
}

function monthIndex(date: Date) {
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
}

function formatMonthBucket(idx: number) {
  const year = Math.floor(idx / 12);
  const month = idx % 12;
  const key = `${year}-${String(month + 1).padStart(2, "0")}`;
  const label = MONTH_FORMAT.format(new Date(Date.UTC(year, month, 1)));
  return { key, label };
}

function quarterIndex(date: Date) {
  return date.getUTCFullYear() * 4 + Math.floor(date.getUTCMonth() / 3);
}

function formatQuarterBucket(idx: number) {
  const year = Math.floor(idx / 4);
  const quarter = (idx % 4) + 1;
  return { key: `${year}-Q${quarter}`, label: `Q${quarter} ${year}` };
}

function buildTimeline(rows: DashboardProjectRow[]): {
  granularity: TimelineGranularity;
  buckets: TimelineBucket[];
} {
  if (rows.length === 0) {
    return { granularity: "month", buckets: [] };
  }

  let minTime = Infinity;
  let maxTime = -Infinity;
  for (const row of rows) {
    const t = row.createdAt.getTime();
    if (t < minTime) minTime = t;
    if (t > maxTime) maxTime = t;
  }

  const minDate = new Date(minTime);
  const maxDate = new Date(maxTime);
  const monthSpan = monthIndex(maxDate) - monthIndex(minDate) + 1;

  if (monthSpan <= 18) {
    return fillBuckets("month", rows, monthIndex, formatMonthBucket);
  }
  if (monthSpan <= 48) {
    return fillBuckets("quarter", rows, quarterIndex, formatQuarterBucket);
  }
  return fillBuckets(
    "year",
    rows,
    (d) => d.getUTCFullYear(),
    (year) => ({ key: String(year), label: String(year) }),
  );
}

function fillBuckets(
  granularity: TimelineGranularity,
  rows: DashboardProjectRow[],
  indexOf: (date: Date) => number,
  format: (idx: number) => { key: string; label: string },
): { granularity: TimelineGranularity; buckets: TimelineBucket[] } {
  const counts = new Map<number, number>();
  let minIdx = Infinity;
  let maxIdx = -Infinity;

  for (const row of rows) {
    const idx = indexOf(row.createdAt);
    if (idx < minIdx) minIdx = idx;
    if (idx > maxIdx) maxIdx = idx;
    counts.set(idx, (counts.get(idx) ?? 0) + 1);
  }

  const buckets: TimelineBucket[] = [];
  for (let idx = minIdx; idx <= maxIdx; idx += 1) {
    const { key, label } = format(idx);
    buckets.push({ key, label, count: counts.get(idx) ?? 0 });
  }
  return { granularity, buckets };
}

/**
 * Computes KPIs, timeline buckets, category breakdown, and top technologies
 * from project rows and public engagement totals.
 */
export function buildProjectsDashboard(
  rows: DashboardProjectRow[],
  totals: DashboardTotals,
): ProjectsDashboardStats {
  const technologies = buildTechnologies(rows);
  return {
    kpis: {
      projects: rows.length,
      reactions: totals.reactions,
      comments: totals.comments,
      shares: totals.shares,
      topTech: technologies[0] ?? null,
    },
    timeline: buildTimeline(rows),
    categories: buildCategories(rows),
    topTechnologies: technologies.slice(0, MAX_TOP_TECHNOLOGIES),
  };
}
