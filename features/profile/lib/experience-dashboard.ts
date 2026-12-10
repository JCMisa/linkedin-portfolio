import type { ExperiencesType, SkillsType } from "@/db/schema";
import { richTextToPlainText } from "@/lib/rich-text";

export type ExperienceEntry = {
  id: string;
  title: string;
  company: string | null;
  description: string;
  bannerImg: string;
  dateFrom: string;
  dateTo: string;
  skills: string[];
  startMs: number | null;
  endMs: number | null;
  months: number;
  durationLabel: string | null;
  isCurrent: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type ExperienceTimelineBar = {
  id: string;
  title: string;
  company: string | null;
  dateFrom: string;
  dateTo: string;
  startMs: number;
  endMs: number;
  months: number;
  durationLabel: string;
  isCurrent: boolean;
};

export type ExperienceSkillItem = {
  name: string;
  count: number;
};

export type ExperienceDurationItem = {
  id: string;
  title: string;
  company: string | null;
  months: number;
  durationLabel: string;
};

export type ExperienceDashboardData = {
  kpis: {
    experienceLabel: string;
    totalMonths: number;
    roles: number;
    activeRoles: number;
    companies: number;
    skillsUsed: number;
    topSkill: ExperienceSkillItem | null;
  };
  timeline: {
    minMs: number;
    maxMs: number;
    items: ExperienceTimelineBar[];
  };
  topSkills: ExperienceSkillItem[];
  roleDurations: ExperienceDurationItem[];
  entries: ExperienceEntry[];
};

const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30.4375;
const MAX_BREAKDOWN_ITEMS = 8;
const COMPANY_SEPARATORS = [" at ", " @ ", " | ", " — ", " – ", " - "];

function parseDateMs(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ms = Date.parse(`${trimmed}T00:00:00.000Z`);
    return Number.isNaN(ms) ? null : ms;
  }
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? null : ms;
}

export function formatDurationMonths(months: number): string {
  if (months <= 0) return "0 mos";
  const years = Math.floor(months / 12);
  const rem = months % 12;
  if (years > 0 && rem > 0) {
    return `${years} ${years === 1 ? "yr" : "yrs"} ${rem} ${rem === 1 ? "mo" : "mos"}`;
  }
  if (years > 0) {
    return `${years} ${years === 1 ? "yr" : "yrs"}`;
  }
  return `${rem} ${rem === 1 ? "mo" : "mos"}`;
}

function formatTotalYearsLabel(totalMonths: number): string {
  if (totalMonths <= 0) return "0 mos";
  if (totalMonths < 12) {
    return `${totalMonths} ${totalMonths === 1 ? "mo" : "mos"}`;
  }
  const years = totalMonths / 12;
  if (totalMonths % 12 === 0) {
    return `${years} ${years === 1 ? "yr" : "yrs"}`;
  }
  return `${years.toFixed(1)} yrs`;
}

function extractCompany(exp: ExperiencesType): string | null {
  const explicit = exp.company?.trim();
  if (explicit) return explicit;

  const lower = exp.title.toLowerCase();
  for (const sep of COMPANY_SEPARATORS) {
    const idx = lower.lastIndexOf(sep);
    if (idx > 0) {
      const candidate = exp.title.slice(idx + sep.length).trim();
      if (candidate.length >= 2) return candidate;
    }
  }
  return null;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildCatalogMatchers(skillsCatalog: SkillsType[]) {
  const seen = new Set<string>();
  const matchers: { key: string; name: string; regex: RegExp }[] = [];

  for (const group of skillsCatalog) {
    for (const raw of group.items ?? []) {
      const name = raw.trim();
      if (name.length < 2) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      matchers.push({
        key,
        name,
        regex: new RegExp(`(?<![a-z0-9])${escapeRegex(name)}(?![a-z0-9])`, "i"),
      });
    }
  }
  return matchers;
}

function resolveRoleSkills(
  exp: ExperiencesType,
  matchers: ReturnType<typeof buildCatalogMatchers>,
): string[] {
  const seen = new Set<string>();
  const resolved: string[] = [];

  const pushSkill = (raw: string) => {
    const label = raw.trim();
    if (!label) return;
    const key = label.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    resolved.push(label);
  };

  for (const raw of exp.skills ?? []) {
    pushSkill(raw);
  }

  const haystack = `${exp.title}\n${richTextToPlainText(exp.description)}`;
  for (const matcher of matchers) {
    if (!seen.has(matcher.key) && matcher.regex.test(haystack)) {
      seen.add(matcher.key);
      resolved.push(matcher.name);
    }
  }
  return resolved;
}

function mergeIntervals(
  intervals: { startMs: number; endMs: number }[],
): { startMs: number; endMs: number }[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.startMs - b.startMs);
  const merged = [{ ...sorted[0] }];

  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.startMs <= prev.endMs) {
      prev.endMs = Math.max(prev.endMs, curr.endMs);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

function monthsForSpan(startMs: number, endMs: number): number {
  return Math.max(1, Math.round((endMs - startMs) / MS_PER_MONTH));
}

function sortEntries(entries: ExperienceEntry[]): ExperienceEntry[] {
  const endRank = (e: ExperienceEntry) =>
    e.isCurrent ? Number.POSITIVE_INFINITY : (e.endMs ?? 0);
  const startRank = (e: ExperienceEntry) => e.startMs ?? 0;

  return [...entries].sort(
    (a, b) =>
      endRank(b) - endRank(a) ||
      startRank(b) - startRank(a) ||
      a.title.localeCompare(b.title, "en-US"),
  );
}

function buildTopSkills(entries: ExperienceEntry[]): {
  skillsUsed: number;
  topSkills: ExperienceSkillItem[];
} {
  const counts = new Map<
    string,
    { count: number; variants: Map<string, number> }
  >();

  for (const entry of entries) {
    for (const skill of entry.skills) {
      const key = skill.toLowerCase();
      let bucket = counts.get(key);
      if (!bucket) {
        bucket = { count: 0, variants: new Map() };
        counts.set(key, bucket);
      }
      bucket.count += 1;
      bucket.variants.set(skill, (bucket.variants.get(skill) ?? 0) + 1);
    }
  }

  const pickLabel = (variants: Map<string, number>) => {
    let best = "";
    let hits = -1;
    for (const [label, count] of variants) {
      if (count > hits) {
        best = label;
        hits = count;
      }
    }
    return best;
  };

  const ranked = [...counts.values()]
    .map(({ count, variants }) => ({ name: pickLabel(variants), count }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.name.localeCompare(b.name, "en-US", { sensitivity: "base" }),
    );

  return {
    skillsUsed: ranked.length,
    topSkills: ranked.slice(0, MAX_BREAKDOWN_ITEMS),
  };
}

/**
 * Aggregates career KPIs, merged duration, timeline bars, skills breakdown,
 * and sorted entries for the /experiences dashboard.
 */
export function buildExperienceDashboard(
  experiences: ExperiencesType[],
  skillsCatalog: SkillsType[],
  now: Date,
): ExperienceDashboardData {
  const nowMs = now.getTime();
  const matchers = buildCatalogMatchers(skillsCatalog);
  const intervals: { startMs: number; endMs: number }[] = [];
  const companies = new Set<string>();

  const normalized: ExperienceEntry[] = experiences.map((exp) => {
    const startMs = parseDateMs(exp.dateFrom);
    const parsedEnd = parseDateMs(exp.dateTo);
    const isCurrent =
      !exp.dateTo.trim() || (parsedEnd !== null && parsedEnd >= nowMs);
    const endMs =
      startMs === null
        ? parsedEnd
        : Math.max(startMs, isCurrent ? nowMs : (parsedEnd ?? nowMs));

    const months =
      startMs !== null && endMs !== null ? monthsForSpan(startMs, endMs) : 0;
    if (startMs !== null && endMs !== null) {
      intervals.push({ startMs, endMs });
    }

    const company = extractCompany(exp);
    if (company) companies.add(company.toLowerCase());

    return {
      id: exp.id,
      title: exp.title,
      company,
      description: exp.description,
      bannerImg: exp.bannerImg,
      dateFrom: exp.dateFrom,
      dateTo: exp.dateTo,
      skills: resolveRoleSkills(exp, matchers),
      startMs,
      endMs,
      months,
      durationLabel: months > 0 ? formatDurationMonths(months) : null,
      isCurrent,
      createdAt: exp.createdAt,
      updatedAt: exp.updatedAt,
    };
  });

  const entries = sortEntries(normalized);
  const merged = mergeIntervals(intervals);
  const totalMonths = merged.reduce(
    (sum, span) => sum + monthsForSpan(span.startMs, span.endMs),
    0,
  );
  const { skillsUsed, topSkills } = buildTopSkills(entries);

  const timelineItems: ExperienceTimelineBar[] = entries
    .filter(
      (e): e is ExperienceEntry & { startMs: number; endMs: number } =>
        e.startMs !== null && e.endMs !== null && e.months > 0,
    )
    .map((e) => ({
      id: e.id,
      title: e.title,
      company: e.company,
      dateFrom: e.dateFrom,
      dateTo: e.dateTo,
      startMs: e.startMs,
      endMs: e.endMs,
      months: e.months,
      durationLabel: e.durationLabel!,
      isCurrent: e.isCurrent,
    }));

  const minMs = timelineItems.length
    ? Math.min(...timelineItems.map((i) => i.startMs))
    : nowMs;
  const maxMs = timelineItems.length
    ? Math.max(...timelineItems.map((i) => i.endMs))
    : nowMs;

  const roleDurations = [...timelineItems]
    .sort((a, b) => b.months - a.months || a.title.localeCompare(b.title))
    .slice(0, MAX_BREAKDOWN_ITEMS)
    .map(({ id, title, company, months, durationLabel }) => ({
      id,
      title,
      company,
      months,
      durationLabel,
    }));

  return {
    kpis: {
      experienceLabel: formatTotalYearsLabel(totalMonths),
      totalMonths,
      roles: entries.length,
      activeRoles: entries.filter((e) => e.isCurrent).length,
      companies: companies.size,
      skillsUsed,
      topSkill: topSkills[0] ?? null,
    },
    timeline: { minMs, maxMs, items: timelineItems },
    topSkills,
    roleDurations,
    entries,
  };
}
