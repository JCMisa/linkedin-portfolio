import { richTextToPlainText } from "@/lib/rich-text";

export type DashboardCertificateRow = {
  title: string;
  description: string | null;
  acquiredDate: Date | null;
  createdAt: Date;
};

export type CertificateYearBucket = {
  year: string;
  count: number;
};

export type CertificateIssuerItem = {
  name: string;
  count: number;
};

export type CertificatesDashboardStats = {
  kpis: {
    total: number;
    issuers: number;
    latestYear: number | null;
    latestYearCount: number;
    topIssuer: CertificateIssuerItem | null;
  };
  byYear: CertificateYearBucket[];
  byIssuer: CertificateIssuerItem[];
  availableYears: number[];
};

const MAX_ISSUERS = 8;

const KNOWN_ISSUERS: { pattern: RegExp; name: string }[] = [
  { pattern: /\b(?:amazon web services|aws)\b/i, name: "AWS" },
  { pattern: /\bgoogle(?:\s+cloud)?\b/i, name: "Google" },
  { pattern: /\bcisco\b/i, name: "Cisco" },
  { pattern: /\bmicrosoft\b/i, name: "Microsoft" },
  { pattern: /\bmeta\b/i, name: "Meta" },
  { pattern: /\bibm\b/i, name: "IBM" },
  { pattern: /\boracle\b/i, name: "Oracle" },
  { pattern: /\bmongodb\b/i, name: "MongoDB" },
  { pattern: /\bvercel\b/i, name: "Vercel" },
  { pattern: /\bcloudflare\b/i, name: "Cloudflare" },
  { pattern: /\bfreecodecamp\b/i, name: "freeCodeCamp" },
  { pattern: /\bcoursera\b/i, name: "Coursera" },
  { pattern: /\budemy\b/i, name: "Udemy" },
  { pattern: /\bsimplilearn\b/i, name: "Simplilearn" },
  { pattern: /\b(?:certiport|pearson vue)\b/i, name: "Certiport" },
  { pattern: /\bzuitt\b/i, name: "Zuitt" },
  { pattern: /\blinkedin(?:\s+learning)?\b/i, name: "LinkedIn" },
  { pattern: /\bhackerrank\b/i, name: "HackerRank" },
  { pattern: /\bcredly\b/i, name: "Credly" },
  { pattern: /\bdeeplearning\.ai\b/i, name: "DeepLearning.AI" },
  { pattern: /\banthropic\b/i, name: "Anthropic" },
  { pattern: /\bopenai\b/i, name: "OpenAI" },
  { pattern: /\bgithub\b/i, name: "GitHub" },
  { pattern: /\bpostman\b/i, name: "Postman" },
  { pattern: /\bsololearn\b/i, name: "Sololearn" },
  { pattern: /\bcodecademy\b/i, name: "Codecademy" },
  { pattern: /\bedx\b/i, name: "edX" },
  { pattern: /\bdict\b/i, name: "DICT" },
  { pattern: /\btesda\b/i, name: "TESDA" },
  {
    pattern: /\b(?:laguna state polytechnic university|lspu)\b/i,
    name: "LSPU",
  },
];

const ISSUER_SEPARATORS = [" by ", " from ", " | "];

function matchKnownIssuer(text: string): string | null {
  for (const { pattern, name } of KNOWN_ISSUERS) {
    if (pattern.test(text)) return name;
  }
  return null;
}

/**
 * Infers the issuing organization from a certificate's title or description,
 * falling back to "Other" when no issuer is identifiable.
 */
export function inferCertificateIssuer(
  title: string,
  description: string | null,
): string {
  const fromTitle = matchKnownIssuer(title);
  if (fromTitle) return fromTitle;

  if (description) {
    const plainDescription = richTextToPlainText(description);
    const fromDesc = plainDescription
      ? matchKnownIssuer(plainDescription)
      : null;
    if (fromDesc) return fromDesc;
  }

  const lower = title.toLowerCase();
  for (const sep of ISSUER_SEPARATORS) {
    const idx = lower.lastIndexOf(sep);
    if (idx > 0) {
      const candidate = title.slice(idx + sep.length).trim();
      if (candidate.length >= 2 && candidate.length <= 40) return candidate;
    }
  }

  return "Other";
}

function buildYearBuckets(rows: DashboardCertificateRow[]): {
  byYear: CertificateYearBucket[];
  latestYear: number | null;
  latestYearCount: number;
  availableYears: number[];
} {
  const counts = new Map<number, number>();
  for (const row of rows) {
    if (!row.acquiredDate) continue;
    const year = row.acquiredDate.getUTCFullYear();
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }

  if (counts.size === 0) {
    return {
      byYear: [],
      latestYear: null,
      latestYearCount: 0,
      availableYears: [],
    };
  }

  const years = [...counts.keys()].sort((a, b) => a - b);
  const minYear = years[0];
  const maxYear = years[years.length - 1];
  const byYear: CertificateYearBucket[] = [];

  for (let year = minYear; year <= maxYear; year += 1) {
    byYear.push({ year: String(year), count: counts.get(year) ?? 0 });
  }

  return {
    byYear,
    latestYear: maxYear,
    latestYearCount: counts.get(maxYear) ?? 0,
    availableYears: [...years].reverse(),
  };
}

function buildIssuerBreakdown(rows: DashboardCertificateRow[]): {
  issuersCount: number;
  topIssuer: CertificateIssuerItem | null;
  byIssuer: CertificateIssuerItem[];
} {
  const counts = new Map<string, number>();

  for (const row of rows) {
    const issuer = inferCertificateIssuer(row.title, row.description);
    counts.set(issuer, (counts.get(issuer) ?? 0) + 1);
  }

  const sorted = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => {
      if (a.name === "Other" && b.name !== "Other") return 1;
      if (b.name === "Other" && a.name !== "Other") return -1;
      return (
        b.count - a.count ||
        a.name.localeCompare(b.name, "en-US", { sensitivity: "base" })
      );
    });

  const named = sorted.filter((item) => item.name !== "Other");

  return {
    issuersCount: named.length,
    topIssuer: named[0] ?? null,
    byIssuer: sorted.slice(0, MAX_ISSUERS),
  };
}

/**
 * Computes /certificates dashboard KPIs, continuous year buckets, and ranked
 * issuer breakdown from certificate rows.
 */
export function buildCertificatesDashboard(
  rows: DashboardCertificateRow[],
): CertificatesDashboardStats {
  const years = buildYearBuckets(rows);
  const issuers = buildIssuerBreakdown(rows);

  return {
    kpis: {
      total: rows.length,
      issuers: issuers.issuersCount,
      latestYear: years.latestYear,
      latestYearCount: years.latestYearCount,
      topIssuer: issuers.topIssuer,
    },
    byYear: years.byYear,
    byIssuer: issuers.byIssuer,
    availableYears: years.availableYears,
  };
}
