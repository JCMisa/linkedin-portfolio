import { describe, expect, it } from "vitest";
import type { ExperiencesType, SkillsType } from "@/db/schema";
import {
  buildExperienceDashboard,
  formatDurationMonths,
} from "./experience-dashboard";

const now = new Date("2026-12-01T00:00:00.000Z");
const ts = new Date("2026-01-01T00:00:00.000Z");

const makeExp = (
  overrides: Partial<ExperiencesType> & Pick<ExperiencesType, "id" | "title">,
): ExperiencesType => ({
  description: "",
  bannerImg: "",
  dateFrom: "2025-01-01",
  dateTo: "",
  createdAt: ts,
  updatedAt: ts,
  ...overrides,
});

const catalog: SkillsType[] = [
  {
    id: "s1",
    title: "Frontend",
    description: "",
    items: ["Next.js", "TypeScript", "React", "C"],
    createdAt: ts,
    updatedAt: ts,
  },
];

describe("formatDurationMonths", () => {
  it("formats months, years, and combined spans", () => {
    expect(formatDurationMonths(0)).toBe("0 mos");
    expect(formatDurationMonths(1)).toBe("1 mo");
    expect(formatDurationMonths(8)).toBe("8 mos");
    expect(formatDurationMonths(12)).toBe("1 yr");
    expect(formatDurationMonths(27)).toBe("2 yrs 3 mos");
  });
});

describe("buildExperienceDashboard", () => {
  it("handles an empty experience list", () => {
    const result = buildExperienceDashboard([], catalog, now);

    expect(result.kpis).toEqual({
      experienceLabel: "0 mos",
      totalMonths: 0,
      roles: 0,
      activeRoles: 0,
      companies: 0,
      skillsUsed: 0,
      topSkill: null,
    });
    expect(result.timeline.items).toEqual([]);
    expect(result.entries).toEqual([]);
  });

  it("merges overlapping intervals instead of double-counting tenure", () => {
    const result = buildExperienceDashboard(
      [
        makeExp({
          id: "1",
          title: "Full-Stack Developer at Acme",
          dateFrom: "2024-01-01",
          dateTo: "2025-07-01",
        }),
        makeExp({
          id: "2",
          title: "Freelance Engineer @ Studio",
          dateFrom: "2024-06-01",
          dateTo: "2026-01-01",
        }),
      ],
      catalog,
      now,
    );

    // Merged span is 2024-01-01 to 2026-01-01 = 24 months (2 yrs), not 18 + 19
    expect(result.kpis.totalMonths).toBe(24);
    expect(result.kpis.experienceLabel).toBe("2 yrs");
    expect(result.kpis.roles).toBe(2);
    expect(result.kpis.activeRoles).toBe(0);
    expect(result.kpis.companies).toBe(2);
  });

  it("extracts companies, matches skills safely, and prioritizes current roles", () => {
    const result = buildExperienceDashboard(
      [
        makeExp({
          id: "past",
          title: "Junior Dev - OldCo",
          description: "Built apps with React and TypeScript.",
          dateFrom: "2024-01-01",
          dateTo: "2024-07-01",
          skills: ["PostgreSQL", "react"],
        }),
        makeExp({
          id: "current",
          title: "Lead Engineer",
          company: "Acme Labs",
          description: "Creation of Next.js platforms using TypeScript.",
          dateFrom: "2025-12-01",
          dateTo: "",
        }),
      ],
      catalog,
      now,
    );

    expect(result.entries.map((e) => e.id)).toEqual(["current", "past"]);
    expect(result.kpis.activeRoles).toBe(1);
    expect(result.kpis.companies).toBe(2);

    // "Creation" must not match "React", and 1-char "C" is skipped in implicit scan
    const current = result.entries[0];
    expect(current.company).toBe("Acme Labs");
    expect(current.isCurrent).toBe(true);
    expect(current.skills).toEqual(["Next.js", "TypeScript"]);

    // TypeScript appears in both roles
    expect(result.topSkills[0]).toEqual({ name: "TypeScript", count: 2 });
    expect(result.kpis.topSkill).toEqual({ name: "TypeScript", count: 2 });
    expect(result.kpis.skillsUsed).toBe(4);
  });

  it("ranks role durations longest first and sets timeline bounds", () => {
    const result = buildExperienceDashboard(
      [
        makeExp({
          id: "short",
          title: "Intern at Alpha",
          dateFrom: "2025-01-01",
          dateTo: "2025-04-01",
        }),
        makeExp({
          id: "long",
          title: "Engineer at Beta",
          dateFrom: "2023-01-01",
          dateTo: "2025-01-01",
        }),
      ],
      catalog,
      now,
    );

    expect(result.roleDurations.map((r) => r.id)).toEqual(["long", "short"]);
    expect(result.timeline.minMs).toBe(Date.parse("2023-01-01T00:00:00.000Z"));
    expect(result.timeline.maxMs).toBe(Date.parse("2025-04-01T00:00:00.000Z"));
  });

  it("strips HTML tags and link attributes before resolving role skills", () => {
    const result = buildExperienceDashboard(
      [
        makeExp({
          id: "rich",
          title: "Platform Engineer",
          description:
            '<p>Shipped <strong>Next</strong>.js &amp; <u>TypeScript</u> services with <a href="https://react.dev">docs</a>.</p>',
          dateFrom: "2025-01-01",
          dateTo: "",
        }),
      ],
      catalog,
      now,
    );

    expect(result.entries[0].skills).toEqual(["Next.js", "TypeScript"]);
  });
});
