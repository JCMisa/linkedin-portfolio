import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { env } from "@/lib/env";
import { siteConfig } from "@/lib/seo";

export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export interface ContributionDay {
  date: string;
  count: number;
  level: ContributionLevel;
}

export interface ContributionMonth {
  name: string;
  totalWeeks: number;
}

export interface ContributionYearSeries {
  /** `"last"` for rolling last year, or `"2026"` etc. */
  key: string;
  label: string;
  periodLabel: string;
  totalContributions: number;
  months: ContributionMonth[];
  /** Oldest-to-newest week columns, each holding up to 7 day cells. */
  weeks: ContributionDay[][];
}

export interface GitHubContributions {
  username: string;
  series: ContributionYearSeries[];
}

const GITHUB_LEVEL_MAP: Record<string, ContributionLevel> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const MAX_SELECTABLE_YEARS = 4;
const REQUEST_TIMEOUT_MS = 4000;

const OVERVIEW_QUERY = `
  query ($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionYears
        contributionCalendar {
          totalContributions
          months {
            name
            totalWeeks
          }
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

export interface GraphQLCalendar {
  totalContributions?: number;
  months?: Array<{ name?: string; totalWeeks?: number }>;
  weeks?: Array<{
    contributionDays?: Array<{
      date?: string;
      contributionCount?: number;
      contributionLevel?: string;
    }>;
  }>;
}

interface OverviewResponse {
  data?: {
    user?: {
      contributionsCollection?: {
        contributionYears?: number[];
        contributionCalendar?: GraphQLCalendar;
      };
    } | null;
  };
  errors?: Array<{ message?: string }>;
}

interface YearsResponse {
  data?: {
    user?: Record<string, { contributionCalendar?: GraphQLCalendar }> | null;
  };
  errors?: Array<{ message?: string }>;
}

/** Extracts a GitHub handle from a profile URL or falls back to `siteConfig`. */
export function parseGitHubUsername(githubLink?: string | null): string {
  const candidate = (githubLink || siteConfig.links.github).trim();
  const match = candidate.match(/github\.com\/([A-Za-z0-9-]+)/i);
  if (match?.[1]) return match[1];
  const plain = candidate.replace(/^@/, "").split("/")[0];
  return plain || "JCMisa";
}

/** Maps a raw GitHub GraphQL calendar object into a typed year series. */
export function mapContributionCalendar(
  key: string,
  label: string,
  periodLabel: string,
  calendar?: GraphQLCalendar | null,
): ContributionYearSeries | null {
  if (!calendar?.weeks?.length) return null;

  return {
    key,
    label,
    periodLabel,
    totalContributions: calendar.totalContributions ?? 0,
    months: (calendar.months ?? [])
      .filter((m): m is { name: string; totalWeeks: number } =>
        Boolean(m.name && m.totalWeeks),
      )
      .map((m) => ({ name: m.name, totalWeeks: m.totalWeeks })),
    weeks: calendar.weeks.map((week) =>
      (week.contributionDays ?? []).map((day) => ({
        date: day.date ?? "",
        count: day.contributionCount ?? 0,
        level: GITHUB_LEVEL_MAP[day.contributionLevel ?? "NONE"] ?? 0,
      })),
    ),
  };
}

/**
 * Pure helper mapping the primary rolling overview + optional per-year aliases
 * into an ordered series list starting with `"Last year"`.
 */
export function toGitHubContributions(
  username: string,
  overview: OverviewResponse,
  yearlyCalendars?: Record<string, GraphQLCalendar | undefined>,
): GitHubContributions | null {
  const collection = overview.data?.user?.contributionsCollection;
  const rolling = mapContributionCalendar(
    "last",
    "Last year",
    "in the last year",
    collection?.contributionCalendar,
  );
  if (!rolling) return null;

  const series: ContributionYearSeries[] = [rolling];
  const years = (collection?.contributionYears ?? []).slice(
    0,
    MAX_SELECTABLE_YEARS,
  );

  for (const year of years) {
    const key = String(year);
    const mapped = mapContributionCalendar(
      key,
      key,
      `in ${key}`,
      yearlyCalendars?.[key],
    );
    if (mapped) series.push(mapped);
  }

  return { username, series };
}

function buildYearsQuery(years: number[]): string {
  const fields = years
    .map(
      (year, idx) => `
      y${idx}: contributionsCollection(
        from: "${year}-01-01T00:00:00Z"
        to: "${year}-12-31T23:59:59Z"
      ) {
        contributionCalendar {
          totalContributions
          months {
            name
            totalWeeks
          }
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }`,
    )
    .join("\n");

  return `query ($login: String!) { user(login: $login) { ${fields} } }`;
}

async function postGitHubGraphQL<T>(
  token: string,
  query: string,
  variables: Record<string, string>,
): Promise<T | null> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "jcm-linkedin-portfolio",
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    console.warn(`[github-contributions] HTTP ${res.status}`);
    return null;
  }

  return (await res.json()) as T;
}

/**
 * Fetches live GitHub contribution calendars (rolling last year + up to 4
 * active years) via GitHub GraphQL API. Cached for an hour (`"use cache"`);
 * returns `null` if `GITHUB_TOKEN` is unset or GitHub is unreachable.
 */
export async function getGitHubContributions(
  githubLink?: string | null,
): Promise<GitHubContributions | null> {
  "use cache";
  cacheTag("github-contributions");
  cacheLife("hours");

  const token = env.GITHUB_TOKEN;
  if (!token) return null;

  const username = parseGitHubUsername(githubLink);

  try {
    const overview = await postGitHubGraphQL<OverviewResponse>(
      token,
      OVERVIEW_QUERY,
      { login: username },
    );
    if (!overview) return null;
    if (overview.errors?.length) {
      console.warn(
        `[github-contributions] GraphQL error: ${overview.errors[0]?.message ?? "unknown"}`,
      );
      return null;
    }

    const years = (
      overview.data?.user?.contributionsCollection?.contributionYears ?? []
    ).slice(0, MAX_SELECTABLE_YEARS);

    const yearlyCalendars: Record<string, GraphQLCalendar | undefined> = {};
    if (years.length > 0) {
      const yearsRes = await postGitHubGraphQL<YearsResponse>(
        token,
        buildYearsQuery(years),
        { login: username },
      );
      if (yearsRes?.data?.user && !yearsRes.errors?.length) {
        years.forEach((year, idx) => {
          yearlyCalendars[String(year)] =
            yearsRes.data?.user?.[`y${idx}`]?.contributionCalendar;
        });
      }
    }

    return toGitHubContributions(username, overview, yearlyCalendars);
  } catch (error) {
    console.warn("[github-contributions] fetch failed", error);
    return null;
  }
}
