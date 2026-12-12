import { describe, expect, it } from "vitest";
import { buildProjectsDashboard } from "./dashboard";

const utc = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("buildProjectsDashboard", () => {
  it("handles an empty portfolio", () => {
    const stats = buildProjectsDashboard([], {
      reactions: 0,
      comments: 0,
      shares: 0,
    });

    expect(stats.kpis).toEqual({
      projects: 0,
      reactions: 0,
      comments: 0,
      shares: 0,
      topTech: null,
    });
    expect(stats.timeline).toEqual({ granularity: "month", buckets: [] });
    expect(stats.categories).toEqual([
      { key: "software", label: "Software & AI", count: 0 },
      { key: "virtual", label: "Design & Assistance", count: 0 },
      { key: "others", label: "Others", count: 0 },
    ]);
    expect(stats.topTechnologies).toEqual([]);
  });

  it("summarizes KPIs, categories, and top technologies with normalization", () => {
    const stats = buildProjectsDashboard(
      [
        {
          category: "software",
          techStacks: ["Next.js", "TypeScript", "next.js", "  "],
          createdAt: utc("2026-01-15"),
        },
        {
          category: "software",
          techStacks: ["Next.js", "PostgreSQL", "Tailwind CSS"],
          createdAt: utc("2026-03-01"),
        },
        {
          category: "virtual",
          techStacks: ["next.js", "Figma", "TypeScript"],
          createdAt: utc("2026-03-20"),
        },
      ],
      { reactions: 12, comments: 5, shares: 3 },
    );

    expect(stats.kpis).toEqual({
      projects: 3,
      reactions: 12,
      comments: 5,
      shares: 3,
      topTech: { name: "Next.js", count: 3 },
    });

    expect(stats.categories).toEqual([
      { key: "software", label: "Software & AI", count: 2 },
      { key: "virtual", label: "Design & Assistance", count: 1 },
      { key: "others", label: "Others", count: 0 },
    ]);

    expect(stats.topTechnologies).toEqual([
      { name: "Next.js", count: 3 },
      { name: "TypeScript", count: 2 },
      { name: "Figma", count: 1 },
      { name: "PostgreSQL", count: 1 },
      { name: "Tailwind CSS", count: 1 },
    ]);
  });

  it("caps top technologies at 8 and breaks ties alphabetically", () => {
    const techs = [
      "Zod",
      "AWS",
      "Docker",
      "Drizzle",
      "Next.js",
      "Postgres",
      "React",
      "Redis",
      "Tailwind",
      "TypeScript",
    ];
    const stats = buildProjectsDashboard(
      [
        {
          category: "software",
          techStacks: techs,
          createdAt: utc("2026-02-01"),
        },
      ],
      { reactions: 0, comments: 0, shares: 0 },
    );

    expect(stats.topTechnologies).toHaveLength(8);
    expect(stats.topTechnologies.map((t) => t.name)).toEqual([
      "AWS",
      "Docker",
      "Drizzle",
      "Next.js",
      "Postgres",
      "React",
      "Redis",
      "Tailwind",
    ]);
    expect(stats.kpis.topTech).toEqual({ name: "AWS", count: 1 });
  });

  it("fills continuous month buckets when span is up to 18 months", () => {
    const stats = buildProjectsDashboard(
      [
        { category: "software", techStacks: [], createdAt: utc("2026-01-10") },
        { category: "software", techStacks: [], createdAt: utc("2026-01-25") },
        { category: "others", techStacks: [], createdAt: utc("2026-03-05") },
      ],
      { reactions: 0, comments: 0, shares: 0 },
    );

    expect(stats.timeline).toEqual({
      granularity: "month",
      buckets: [
        { key: "2026-01", label: "Jan 2026", count: 2 },
        { key: "2026-02", label: "Feb 2026", count: 0 },
        { key: "2026-03", label: "Mar 2026", count: 1 },
      ],
    });
  });

  it("switches to quarters when span is between 19 and 48 months", () => {
    const stats = buildProjectsDashboard(
      [
        { category: "software", techStacks: [], createdAt: utc("2024-01-10") },
        { category: "software", techStacks: [], createdAt: utc("2025-10-15") },
      ],
      { reactions: 0, comments: 0, shares: 0 },
    );

    expect(stats.timeline.granularity).toBe("quarter");
    expect(stats.timeline.buckets).toEqual([
      { key: "2024-Q1", label: "Q1 2024", count: 1 },
      { key: "2024-Q2", label: "Q2 2024", count: 0 },
      { key: "2024-Q3", label: "Q3 2024", count: 0 },
      { key: "2024-Q4", label: "Q4 2024", count: 0 },
      { key: "2025-Q1", label: "Q1 2025", count: 0 },
      { key: "2025-Q2", label: "Q2 2025", count: 0 },
      { key: "2025-Q3", label: "Q3 2025", count: 0 },
      { key: "2025-Q4", label: "Q4 2025", count: 1 },
    ]);
  });

  it("switches to years when span exceeds 48 months", () => {
    const stats = buildProjectsDashboard(
      [
        { category: "software", techStacks: [], createdAt: utc("2021-02-01") },
        { category: "software", techStacks: [], createdAt: utc("2026-02-01") },
      ],
      { reactions: 0, comments: 0, shares: 0 },
    );

    expect(stats.timeline).toEqual({
      granularity: "year",
      buckets: [
        { key: "2021", label: "2021", count: 1 },
        { key: "2022", label: "2022", count: 0 },
        { key: "2023", label: "2023", count: 0 },
        { key: "2024", label: "2024", count: 0 },
        { key: "2025", label: "2025", count: 0 },
        { key: "2026", label: "2026", count: 1 },
      ],
    });
  });
});
